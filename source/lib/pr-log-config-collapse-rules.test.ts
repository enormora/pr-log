import assert from 'node:assert';
import { createPrLogConfigFromPackageInfo } from './pr-log-config.ts';

test('preserves ignored labels when enabling dependency upgrade grouping', function () {
    const config = createPrLogConfigFromPackageInfo({
        'pr-log': { ignoredLabels: [ 'release' ], collapseDependencyUpgrades: true }
    });

    assert.deepStrictEqual(config.ignoredLabels, [ 'release' ]);
});

test('rejects a non-boolean dependency upgrade setting', function () {
    assert.throws(
        function () {
            createPrLogConfigFromPackageInfo({ 'pr-log': { collapseDependencyUpgrades: 'true' } });
        },
        { message: 'pr-log.collapseDependencyUpgrades must be a boolean' }
    );
});

test('reads highest-version collapse rules from package info', function () {
    const config = createPrLogConfigFromPackageInfo({
        'pr-log': {
            collapseRules: [
                {
                    label: 'upgrade',
                    pattern: '^Update dependency (?<dependency>.+?) to (?<to>.+?)$',
                    replace: 'Update dependency $<dependency> to $<to>',
                    versionGroup: 'to'
                }
            ]
        }
    });

    assert.deepStrictEqual(
        config.collapseRules.map(function (collapseRule) {
            return {
                ...collapseRule,
                pattern: collapseRule.pattern.source,
                patternFlags: collapseRule.pattern.flags
            };
        }),
        [
            {
                label: 'upgrade',
                pattern: '^Update dependency (?<dependency>.+?) to (?<to>.+?)$',
                patternFlags: 'u',
                replace: 'Update dependency $<dependency> to $<to>',
                keyGroup: 'dependency',
                versionGroup: 'to'
            }
        ]
    );
});

test('reads versionless collapse rules from package info', function () {
    const config = createPrLogConfigFromPackageInfo({
        'pr-log': {
            collapseRules: [
                {
                    label: 'upgrade',
                    pattern: '^⬆️ Update (?<dependency>.+?)$',
                    replace: '⬆️ Update $<dependency>',
                    collapse: 'same'
                }
            ]
        }
    });

    assert.deepStrictEqual(
        config.collapseRules.map(function (collapseRule) {
            return {
                ...collapseRule,
                pattern: collapseRule.pattern.source,
                patternFlags: collapseRule.pattern.flags
            };
        }),
        [
            {
                label: 'upgrade',
                pattern: '^⬆️ Update (?<dependency>.+?)$',
                patternFlags: 'u',
                replace: '⬆️ Update $<dependency>',
                keyGroup: 'dependency',
                collapse: 'same'
            }
        ]
    );
});

test('throws when a collapse rule uses an unknown collapse mode', function () {
    assert.throws(
        function () {
            createPrLogConfigFromPackageInfo({
                'pr-log': {
                    collapseRules: [
                        {
                            label: 'upgrade',
                            pattern: '^⬆️ Update (?<dependency>.+?)$',
                            replace: '⬆️ Update $<dependency>',
                            collapse: 'latest'
                        }
                    ]
                }
            });
        },
        { message: 'pr-log.collapseRules[].collapse must be "same"' }
    );
});
