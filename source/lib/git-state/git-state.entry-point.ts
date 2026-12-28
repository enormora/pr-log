import { execa } from 'execa';
import { createCommandStringExecutor, createGitCommandRunner } from '../git-command-runner.ts';
import {
    ensureCleanLocalGitStateFactory,
    type EnsureCleanLocalGitState
} from './ensure-clean-local-git-state.ts';
import { findRemoteAliasFactory } from './find-remote-alias.ts';
import { createLocalGitState } from './local-git-state.ts';
import { createRemoteAliasReader } from './remote-alias-reader.ts';

export function createGitStateCheck(workingDirectory: string): (defaultBranch: string) => EnsureCleanLocalGitState {
    const execute = createCommandStringExecutor({ executeFile: execa, workingDirectory });
    const gitCommandRunner = createGitCommandRunner({ execute });
    const localGitState = createLocalGitState({ gitCommandRunner });
    const remoteAliasReader = createRemoteAliasReader({ gitCommandRunner });
    const findRemoteAlias = findRemoteAliasFactory({ remoteAliasReader });

    return function createCleanGitStateCheck(defaultBranch) {
        return ensureCleanLocalGitStateFactory({ localGitState, findRemoteAlias }, { defaultBranch });
    };
}
