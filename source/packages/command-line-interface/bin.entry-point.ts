#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { Octokit } from '@octokit/rest';
import loglevel from 'loglevel';
import { createCliRunner, type CliRunnerDependencies } from '../../lib/cli.ts';
import { createJsonFileReader } from '../../lib/read-json-file.ts';
import { prependTextFile } from '../../lib/prepend-text-file.ts';
import { createPullRequestLabelValidator } from '../../lib/validate-pull-request-labels.ts';
import { defaultPrLogConfig } from '../core/core.entry-point.ts';
import { createGitStateCheck } from '../../lib/git-state/git-state.entry-point.ts';
import { createChangelogServices } from './changelog/changelog.entry-point.ts';
import { readPackageMetadata } from './package-metadata.ts';
import { createErrorReporter } from './error-reporter.ts';
import { createProgram } from './program.ts';

loglevel.enableAll();

const readJsonFile = createJsonFileReader({
    async readTextFile(filePath) {
        return fs.readFile(filePath, { encoding: 'utf8' });
    }
});

const packageMetadata = await readPackageMetadata({
    packageJsonUrls: [
        new URL('../../package.json', import.meta.url),
        new URL('../../../package.json', import.meta.url),
        new URL('../../../../../package.json', import.meta.url)
    ],
    readJsonFile
});

const { GH_TOKEN } = process.env;
const githubClient = new Octokit({ auth: GH_TOKEN });

const changelogPath = path.join(process.cwd(), 'CHANGELOG.md');
const createCleanGitStateCheck = createGitStateCheck(process.cwd());
const { getLatestVersionTag, getMergedPullRequests, renderChangelogMarkdown, resolvePullRequestLabels } =
    createChangelogServices(
        GH_TOKEN,
        process.cwd()
    );
const reportError = createErrorReporter({
    writeError(message) {
        console.error(message);
    },
    setExitCode(exitCode) {
        process.exitCode = exitCode;
    }
});

const commandLineInterfaceProgram = createProgram({
    packageMetadata,
    githubToken: GH_TOKEN,
    githubClient,
    changelogPath,
    async readPackageInfo() {
        return readJsonFile(path.join(process.cwd(), 'package.json'));
    },
    createCliRunner({ defaultBranch, packageInfo }) {
        const dependencies: CliRunnerDependencies = {
            defaultPrLogConfig,
            prependTextFile,
            packageInfo,
            logger: loglevel,
            ensureCleanLocalGitState: createCleanGitStateCheck(defaultBranch),
            getLatestVersionTag,
            getMergedPullRequests,
            getCurrentDate() {
                return new Date();
            },
            renderChangelogMarkdown
        };

        return createCliRunner(dependencies);
    },
    createPullRequestLabelValidator({ packageInfo }) {
        return createPullRequestLabelValidator({
            defaultPrLogConfig,
            packageInfo,
            resolvePullRequestLabels
        });
    },
    reportError
});

await commandLineInterfaceProgram.run(process.argv);
