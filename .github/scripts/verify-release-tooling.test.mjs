import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { execa } from 'execa';

const verifier = fileURLToPath(new URL('./verify-release-tooling.sh', import.meta.url));
const version = '1.0.0';
const provenance = {
    name: '@packtory/cli',
    version,
    location: 'node_modules/@packtory/cli',
    attestations: { provenance: { predicateType: 'https://slsa.dev/provenance/v1' } }
};

async function installTool(checkout, tool) {
    const { name, command, binarySource, installedVersion } = tool;
    const directory = join(checkout, 'node_modules', name);
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, 'release-tool'), '', { mode: 0o755 });
    await writeFile(
        join(directory, 'package.json'),
        JSON.stringify({
            name,
            version: installedVersion,
            bin: { [command]: './release-tool' }
        })
    );
    await symlink(binarySource, join(checkout, 'node_modules', '.bin', command));
    return [ `node_modules/${name}`, { version, bin: { [command]: 'release-tool' } } ];
}

async function installTools(checkout, installation) {
    const binaries = join(checkout, 'node_modules', '.bin');
    await mkdir(binaries, { recursive: true });
    await writeFile(join(binaries, 'npm'), '#!/bin/sh\nprintf "%s" "$AUDIT_REPORT"\nexit "$AUDIT_STATUS"\n', {
        mode: 0o755
    });
    const packages = await Promise.all(installation.tools.map(function (tool) {
        return installTool(checkout, tool);
    }));
    await writeFile(join(checkout, 'package-lock.json'), JSON.stringify({ packages: Object.fromEntries(packages) }));
}

async function verifyInstallation(installation) {
    const checkout = await mkdtemp(join(tmpdir(), 'pr-log-release-tooling-'));
    const { mode, attestations, auditStatus } = installation;
    try {
        await installTools(checkout, installation);
        return await execa('/bin/bash', [ verifier, mode ], {
            cwd: checkout,
            timeout: 5000,
            preferLocal: true,
            reject: false,
            env: {
                AUDIT_REPORT: JSON.stringify({ verified: attestations }),
                AUDIT_STATUS: String(auditStatus)
            }
        });
    } finally {
        await rm(checkout, { recursive: true, force: true });
    }
}

const compilationTools = [
    { name: 'rust-just', command: 'just', binarySource: '../rust-just/release-tool', installedVersion: version },
    { name: 'typescript', command: 'tsc', binarySource: '../typescript/release-tool', installedVersion: version }
];
const packtoryTool = {
    name: '@packtory/cli',
    command: 'packtory',
    binarySource: '../@packtory/cli/release-tool',
    installedVersion: version
};
const packtoryInstallation = {
    mode: 'packtory',
    attestations: [ provenance ],
    auditStatus: 0,
    tools: [ ...compilationTools, packtoryTool ]
};

for (const { name, installation, exitCode } of [
    {
        name: 'accepts verified provenance for the installed Packtory CLI',
        installation: packtoryInstallation,
        exitCode: 0
    },
    { name: 'rejects missing provenance', installation: { ...packtoryInstallation, attestations: [] }, exitCode: 1 },
    {
        name: 'rejects provenance for another version',
        installation: { ...packtoryInstallation, attestations: [ { ...provenance, version: '2.0.0' } ] },
        exitCode: 1
    },
    {
        name: 'rejects provenance for a nested installation',
        installation: {
            ...packtoryInstallation,
            attestations: [ { ...provenance, location: 'node_modules/wrapper/node_modules/@packtory/cli' } ]
        },
        exitCode: 1
    },
    {
        name: 'rejects a failed audit with valid-looking provenance',
        installation: { ...packtoryInstallation, auditStatus: 1 },
        exitCode: 1
    },
    {
        name: 'rejects a Packtory executable pointing at another installed tool',
        installation: {
            ...packtoryInstallation,
            tools: [ ...compilationTools, { ...packtoryTool, binarySource: '../typescript/release-tool' } ]
        },
        exitCode: 1
    },
    {
        name: 'rejects an installed Packtory version that differs from the lockfile',
        installation: {
            ...packtoryInstallation,
            tools: [ ...compilationTools, { ...packtoryTool, installedVersion: '2.0.0' } ]
        },
        exitCode: 1
    }
]) {
    test(name, async function () {
        const result = await verifyInstallation(installation);
        assert.strictEqual(result.exitCode, exitCode, result.stderr);
    });
}

for (const { name, auditStatus } of [
    { name: 'audits a source checkout that uses only compilation tools', auditStatus: 0 },
    { name: 'rejects a source checkout when the compilation tool audit fails', auditStatus: 1 }
]) {
    test(name, async function () {
        const result = await verifyInstallation({
            mode: 'compile',
            attestations: [],
            auditStatus,
            tools: compilationTools
        });
        assert.strictEqual(result.exitCode, auditStatus, result.stderr);
    });
}
