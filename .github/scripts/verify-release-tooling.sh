#!/usr/bin/env bash
set -euo pipefail

verify_binary() {
    local name="$1"
    local command="$2"
    local location="node_modules/$name"
    local binary="node_modules/.bin/$command"
    local version target declared_target executable

    version=$(jq -er --arg location "$location" "
        .packages[\$location].version | strings | select(length > 0)
    " package-lock.json) || return
    target=$(jq -er --arg location "$location" --arg command "$command" "
        .packages[\$location].bin[\$command] | strings | select(length > 0)
    " package-lock.json) || return
    if ! declared_target=$(jq -er --arg name "$name" --arg version "$version" --arg command "$command" "
        select(.name == \$name and .version == \$version) | .bin[\$command] | strings | select(length > 0)
    " "$location/package.json"); then
        printf 'Installed %s manifest does not match the lockfile\n' "$name" >&2
        return 1
    fi

    executable=$(realpath "$location/$target") || return
    if [[ "$executable" != "$(pwd -P)/$location/"* || ! -x "$binary" ||
          "$(realpath "$location/$declared_target")" != "$executable" ||
          "$(realpath "$binary")" != "$executable" ]]; then
        printf '%s does not resolve to the locked %s executable in this checkout\n' "$binary" "$name" >&2
        return 1
    fi

    printf '%s\n' "$version"
}

verify_compile_binaries() {
    verify_binary rust-just just >/dev/null
    verify_binary typescript tsc >/dev/null
}

case "${1:-}" in
    packtory)
        verify_compile_binaries
        version=$(verify_binary @packtory/cli packtory)
        if ! npm audit signatures --json --include-attestations | jq -e --arg version "$version" "
            any(.verified[];
                .name == \"@packtory/cli\" and
                .version == \$version and
                .location == \"node_modules/@packtory/cli\" and
                .attestations.provenance.predicateType == \"https://slsa.dev/provenance/v1\")
        " >/dev/null; then
            printf 'Signature audit failed or @packtory/cli@%s is missing verified npm provenance\n' "$version" >&2
            exit 1
        fi
        printf 'Verified npm signatures and provenance for @packtory/cli@%s\n' "$version"
        ;;
    compile)
        verify_compile_binaries
        npm audit signatures
        ;;
    *)
        printf 'Usage: verify-release-tooling.sh {packtory|compile}\n' >&2
        exit 1
        ;;
esac
