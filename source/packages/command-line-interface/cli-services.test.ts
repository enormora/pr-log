import assert from 'node:assert';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execa } from 'execa';
import { defaultPrLogConfig } from '../core/core.entry-point.ts';
import { createGitStateCheck } from '../../lib/git-state/git-state.entry-point.ts';
import { createChangelogServices } from './changelog/changelog.entry-point.ts';

const githubRepo = 'example/changelog';
const releaseTag = 'v1.2.3';

async function withTaggedRepository(check: (directory: string) => Promise<void>): Promise<void> {
    const directory = await mkdtemp(join(tmpdir(), 'pr-log-composition-'));
    const options = { cwd: directory, timeout: 5000 };
    try {
        await execa('git', [ 'init', '--initial-branch=main' ], options);
        await execa('git', [
            '-c',
            'user.name=Release Test',
            '-c',
            'user.email=release@example.test',
            'commit',
            '--allow-empty',
            '--no-gpg-sign',
            '-m',
            'Release baseline'
        ], options);
        await execa('git', [ 'update-ref', `refs/tags/${releaseTag}`, 'HEAD' ], options);
        await check(directory);
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
}

test('the Git state check rejects untracked files in the configured repository', async function () {
    await withTaggedRepository(async function (directory) {
        await writeFile(join(directory, 'pending.txt'), '');
        const checkGitState = createGitStateCheck(directory)('main');

        await assert.rejects(checkGitState(githubRepo), { message: 'Local copy is not clean' });
    });
});

test('the changelog reads the release tag from the configured repository', async function () {
    await withTaggedRepository(async function (directory) {
        const { getLatestVersionTag } = createChangelogServices(undefined, directory);

        assert.strictEqual(await getLatestVersionTag(), releaseTag);
    });
});

test('the changelog finds no merged pull requests after a tag at HEAD', async function () {
    await withTaggedRepository(async function (directory) {
        const { getMergedPullRequests } = createChangelogServices(undefined, directory);

        assert.deepStrictEqual(await getMergedPullRequests(githubRepo, defaultPrLogConfig), []);
    });
});

test('the changelog renderer uses the requested version and date', function () {
    const { renderChangelogMarkdown } = createChangelogServices(undefined, '/unused');
    const markdown = renderChangelogMarkdown({
        config: defaultPrLogConfig,
        currentDate: new Date(2020, 2, 4),
        mergedPullRequests: [],
        githubRepo,
        unreleased: false,
        versionNumber: '1.2.3'
    });

    assert.strictEqual(markdown, '## 1.2.3 (March 4, 2020)\n\n');
});

test('the label resolver returns an empty list for an empty batch', async function () {
    const { resolvePullRequestLabels } = createChangelogServices(undefined, '/unused');
    const labeled = await resolvePullRequestLabels({
        config: defaultPrLogConfig,
        githubRepo,
        pullRequests: [],
        targetName: undefined,
        targetScopedLabelPattern: undefined
    });

    assert.deepStrictEqual(labeled, []);
});
