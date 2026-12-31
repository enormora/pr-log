export PATH := './node_modules/.bin:' + env_var('PATH')

default:
    @just --list

compile:
    tsc --build

eslint *OPTIONS:
    eslint . --max-warnings 0 {{OPTIONS}}

eslint-fix: (eslint '--fix')

lint-filename:
    ls-lint -config tool-configurations/ls-lint.yml

lint-dependencies:
    depcruise source tool-configurations eslint.config.js packtory.config.js --config tool-configurations/dependency-cruiser.config.js

lint-unused-code:
    knip --config tool-configurations/knip.json

lint-duplication:
    jscpd source --config tool-configurations/jscpd.json

lint: eslint lint-filename lint-dependencies lint-unused-code lint-duplication

lint-fix: eslint-fix

alias prepare-packtory-source := compile

prepare-release: compile
    packtory release-pull-request maintain --no-dry-run

validate-release-pr:
    packtory release-pull-request validate

authorize-release-publish *OPTIONS:
    packtory release-pull-request authorize-publish {{OPTIONS}}

publish-release: compile
    packtory release --publish --tag --push --github-release --no-dry-run

publish: compile
    packtory publish --no-dry-run

publish-dry-run: compile
    packtory publish

test-unit:
    mocha --config mocha.config.json

test-unit-with-coverage:
    c8 just test-unit

test-integration:
    mocha --config integration-tests/github-api/mocha.config.json

test:
    just test-unit-with-coverage
    just test-integration
