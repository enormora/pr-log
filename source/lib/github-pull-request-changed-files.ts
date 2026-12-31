import type { Octokit } from '@octokit/rest';
import { determineRepoDetails } from './repo-details.ts';
import type { PullRequestChangedFile, PullRequestChangedFilesReader } from './pull-request-changed-files.ts';

type PullRequestFile = Readonly<Awaited<ReturnType<Octokit['pulls']['listFiles']>>['data'][number]>;

async function getPullRequestChangedFiles(
    githubClient: Readonly<Octokit>,
    githubRepo: string,
    pullRequestId: number
): Promise<readonly PullRequestChangedFile[]> {
    const [ owner, repo ] = determineRepoDetails(githubRepo);
    const files = (await githubClient.paginate(githubClient.pulls.listFiles, {
        owner,
        repo,
        pull_number: pullRequestId
    })) as PullRequestFile[];

    return files.map(function (file) {
        return {
            path: file.filename,
            previousPath: file.previous_filename ?? undefined,
            status: file.status,
            additions: file.additions,
            deletions: file.deletions,
            changes: file.changes
        };
    });
}

export function createGitHubPullRequestChangedFilesReader(
    githubClient: Readonly<Octokit>
): PullRequestChangedFilesReader {
    return {
        async getChangedFiles(githubRepo, pullRequestId) {
            return getPullRequestChangedFiles(githubClient, githubRepo, pullRequestId);
        }
    };
}
