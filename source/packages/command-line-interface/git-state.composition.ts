import { execa } from 'execa';
import {
    ensureCleanLocalGitStateFactory,
    type EnsureCleanLocalGitState
} from '../../lib/ensure-clean-local-git-state.ts';
import { findRemoteAliasFactory } from '../../lib/find-remote-alias.ts';
import { createCommandStringExecutor, createGitCommandRunner } from '../../lib/git-command-runner.ts';
import { createLocalGitState } from '../../lib/local-git-state.ts';
import { createRemoteAliasReader } from '../../lib/remote-alias-reader.ts';

export function composeGitState(workingDirectory: string): (defaultBranch: string) => EnsureCleanLocalGitState {
    const execute = createCommandStringExecutor({ executeFile: execa, workingDirectory });
    const gitCommandRunner = createGitCommandRunner({ execute });
    const localGitState = createLocalGitState({ gitCommandRunner });
    const remoteAliasReader = createRemoteAliasReader({ gitCommandRunner });
    const findRemoteAlias = findRemoteAliasFactory({ remoteAliasReader });

    return function createCleanGitStateCheck(defaultBranch) {
        return ensureCleanLocalGitStateFactory({ localGitState, findRemoteAlias }, { defaultBranch });
    };
}
