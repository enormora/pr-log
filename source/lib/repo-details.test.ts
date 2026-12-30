import assert from 'node:assert';
import { determineRepoDetails } from './repo-details.ts';

test('determineRepoDetails() returns the owner and the repo name', function () {
    assert.deepStrictEqual(determineRepoDetails('any-owner/any-repo'), [ 'any-owner', 'any-repo' ]);
});

test('determineRepoDetails() throws when the repo name is missing', function () {
    assert.throws(function () {
        determineRepoDetails('any-owner');
    }, /^TypeError: Could not find a repository$/u);
});
