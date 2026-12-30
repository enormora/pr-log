const upgradeTitlePrefix = '^(?<prefix>⬆️ )?';
const dependencyCapture = '(?<dependencyQuote>`?)(?<dependency>[^\\s`]+)\\k<dependencyQuote>';
const versionPart = '(?:0|[1-9][0-9]*)';
const versionIdentifier = '[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*';
const versionSuffix = `(?:-${versionIdentifier})?(?:\\+${versionIdentifier})?`;
const versionPattern = `[vV]?${versionPart}(?:\\.${versionPart}(?:\\.${versionPart}${versionSuffix})?)?`;

function createVersionCapture(group: 'from' | 'to'): string {
    return `(?<${group}Quote>\`?)(?<${group}>${versionPattern})\\k<${group}Quote>`;
}

const previousVersionCapture = createVersionCapture('from');
const targetVersionCapture = createVersionCapture('to');

const dependencyUpgradeRuleDefinitions = [
    {
        label: 'upgrade',
        pattern: `${upgradeTitlePrefix}Update dependency ${dependencyCapture} ` +
            `from ${previousVersionCapture} to ${targetVersionCapture}$`,
        replace: '$<prefix>Update dependency $<dependency> from $<from> to $<to>'
    },
    {
        label: 'upgrade',
        pattern: `${upgradeTitlePrefix}Update (?:dependency )?${dependencyCapture} to ${targetVersionCapture}$`,
        replace: '$<prefix>Update dependency $<dependency> to $<to>',
        versionGroup: 'to'
    },
    {
        label: 'upgrade',
        pattern: `${upgradeTitlePrefix}(?<dependency>Lock file maintenance|Update (?:.+ dependencies|eslint))$`,
        replace: '$<prefix>$<dependency>',
        collapse: 'same'
    }
] as const;

export function createDependencyUpgradeRuleDefinitions(): typeof dependencyUpgradeRuleDefinitions {
    return structuredClone(dependencyUpgradeRuleDefinitions);
}
