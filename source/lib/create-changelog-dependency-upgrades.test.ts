import assert from 'node:assert';
import { nothing } from 'true-myth/maybe';
import { createChangelogFactory } from './create-changelog.ts';
import { createPrLogConfigFromPackageInfo, type PrLogConfig } from './pr-log-config.ts';

type MergedTitles = readonly [string, string];

type UpgradeChangelog = {
    readonly title: string;
    readonly label: string;
    readonly mergedTitles: MergedTitles;
    readonly expectedMarkdown: string;
};

const linkedPullRequests =
    '[#2](https://github.com/example/project/pull/2), [#1](https://github.com/example/project/pull/1)';

function renderChangelog(config: PrLogConfig, label: string, mergedTitles: MergedTitles): string {
    const createChangelog = createChangelogFactory({
        config,
        getCurrentDate() {
            return new Date(0);
        }
    });
    const mergedPullRequests = mergedTitles.map(function (title, index) {
        return { id: 2 - index, title, label };
    });

    return createChangelog({
        unreleased: true,
        versionNumber: nothing<string>(),
        githubRepo: 'example/project',
        mergedPullRequests
    });
}

const cases: readonly UpgradeChangelog[] = [
    {
        title: 'collapses a version chain with mixed backticks',
        label: 'upgrade',
        mergedTitles: [
            'Update dependency `parser` from `v1.1.0` to `v1.2.0`',
            'Update dependency parser from v1.0.0 to v1.1.0'
        ],
        expectedMarkdown: '### Dependency Upgrades\n\n' +
            `* Update dependency parser from v1.0.0 to v1.2.0 (${linkedPullRequests})\n\n`
    },
    {
        title: 'uses the highest target version across quoted and unquoted titles',
        label: 'upgrade',
        mergedTitles: [ 'Update dependency parser to v1.9.0', '⬆️ Update `parser` to `v1.10.0`' ],
        expectedMarkdown: '### Dependency Upgrades\n\n' +
            `* ⬆️ Update dependency parser to v1.10.0 (${linkedPullRequests})\n\n`
    },
    {
        title: 'selects the highest major-only target',
        label: 'upgrade',
        mergedTitles: [ 'Update dependency parser to v9', 'Update dependency parser to v10' ],
        expectedMarkdown: `### Dependency Upgrades\n\n* Update dependency parser to v10 (${linkedPullRequests})\n\n`
    },
    {
        title: 'includes version targets with a prerelease suffix',
        label: 'upgrade',
        mergedTitles: [ 'Update dependency parser to v1.2.3', 'Update dependency parser to v1.3.0-beta.1' ],
        expectedMarkdown: '### Dependency Upgrades\n\n' +
            `* Update dependency parser to v1.3.0-beta.1 (${linkedPullRequests})\n\n`
    },
    {
        title: 'leaves identical titles on an unrelated label separate',
        label: 'bug',
        mergedTitles: [ 'Update dependency parser to v1.2.0', 'Update dependency parser to v1.2.0' ],
        expectedMarkdown: [
            '### Bug Fixes',
            '',
            '* Update dependency parser to v1.2.0 ([#2](https://github.com/example/project/pull/2))',
            '* Update dependency parser to v1.2.0 ([#1](https://github.com/example/project/pull/1))',
            '',
            ''
        ]
            .join('\n')
    },
    {
        title: 'leaves targets without a version untouched',
        label: 'upgrade',
        mergedTitles: [ 'Update dependency parser to latest', 'Update dependency parser to next' ],
        expectedMarkdown: [
            '### Dependency Upgrades',
            '',
            '* Update dependency parser to latest ([#2](https://github.com/example/project/pull/2))',
            '* Update dependency parser to next ([#1](https://github.com/example/project/pull/1))',
            '',
            ''
        ]
            .join('\n')
    },
    {
        title: 'leaves number-prefixed non-version targets separate',
        label: 'upgrade',
        mergedTitles: [ 'Update dependency parser to 2026-notes', 'Update dependency parser to 2025-notes' ],
        expectedMarkdown: [
            '### Dependency Upgrades',
            '',
            '* Update dependency parser to 2026-notes ([#2](https://github.com/example/project/pull/2))',
            '* Update dependency parser to 2025-notes ([#1](https://github.com/example/project/pull/1))',
            '',
            ''
        ]
            .join('\n')
    }
];

for (const { title, label, mergedTitles, expectedMarkdown } of cases) {
    test(title, function () {
        const config = createPrLogConfigFromPackageInfo({ 'pr-log': { collapseDependencyUpgrades: true } });
        assert.strictEqual(renderChangelog(config, label, mergedTitles), expectedMarkdown);
    });
}

for (const title of [ 'Lock file maintenance', 'Update eslint', 'Update linting dependencies' ]) {
    test(`collapses repeated ${title} titles`, function () {
        const config = createPrLogConfigFromPackageInfo({ 'pr-log': { collapseDependencyUpgrades: true } });
        const changelog = renderChangelog(config, 'upgrade', [ `⬆️ ${title}`, title ]);

        assert.strictEqual(changelog, `### Dependency Upgrades\n\n* ⬆️ ${title} (${linkedPullRequests})\n\n`);
    });
}

test('applies custom collapse rules before the built-in rules', function () {
    const config = createPrLogConfigFromPackageInfo({
        'pr-log': {
            collapseDependencyUpgrades: true,
            collapseRules: [
                {
                    label: 'upgrade',
                    pattern: '^Update dependency (?<dependency>parser) to v1\\.[0-9]+\\.0$',
                    replace: 'Refresh $<dependency>',
                    collapse: 'same'
                }
            ]
        }
    });

    const expected = `### Dependency Upgrades\n\n* Refresh parser (${linkedPullRequests})\n\n`;
    const changelog = renderChangelog(config, 'upgrade', [
        'Update dependency parser to v1.2.0',
        'Update dependency parser to v1.1.0'
    ]);

    assert.strictEqual(changelog, expected);
});
