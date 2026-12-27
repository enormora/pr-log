import type { CliRunnerDependencies } from '../../lib/cli.ts';
import {
    createChangelogMarkdownRenderer,
    createLatestVersionTagReader,
    createMergedPullRequestReader
} from '../../lib/pr-log-engine-cli-adapter.ts';
import { createPrLogEngine, defaultPrLogConfig, type PrLogEngine } from '../core/core.entry-point.ts';

type ChangelogServices =
    Pick<CliRunnerDependencies, 'getLatestVersionTag' | 'getMergedPullRequests' | 'renderChangelogMarkdown'> &
    Pick<PrLogEngine, 'resolvePullRequestLabels'>;

const labelLookupIntervalMilliseconds = 250;
const maximumRateLimitRetryCount = 3;

export function composeChangelog(githubToken: string | undefined, workingDirectory: string): ChangelogServices {
    const engine = createPrLogEngine({
        githubToken,
        workingDirectory,
        config: { ...defaultPrLogConfig, labelLookupIntervalMilliseconds, maximumRateLimitRetryCount }
    });

    return {
        getLatestVersionTag: createLatestVersionTagReader(engine),
        getMergedPullRequests: createMergedPullRequestReader(engine, {
            targetName: undefined,
            targetScopedLabelPattern: undefined
        }),
        renderChangelogMarkdown: createChangelogMarkdownRenderer(engine),
        async resolvePullRequestLabels(input) {
            return engine.resolvePullRequestLabels(input);
        }
    };
}
