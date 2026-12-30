const testFiles = String.raw`\.test\.ts$`;
const entryPoints = [
    String.raw`^source/packages/.+\.entry-point\.ts$`,
    String.raw`^tool-configurations/[^/]+\.config\.(js|ts)$`,
    String.raw`^(eslint|packtory)\.config\.js$`,
    String.raw`\.d\.cts$`,
    testFiles
];

/**
 * @type {import('dependency-cruiser').IConfiguration}
 */
export default {
    forbidden: [
        {
            name: 'no-circular',
            severity: 'error',
            from: {},
            to: { circular: true }
        },
        {
            name: 'no-orphans',
            severity: 'error',
            from: { orphan: true, pathNot: entryPoints },
            to: {}
        },
        {
            name: 'no-deprecated-npm',
            severity: 'error',
            from: {},
            to: { dependencyTypes: [ 'deprecated' ] }
        },
        {
            name: 'no-duplicate-dep-types',
            severity: 'error',
            from: {},
            to: {
                dependencyTypes: [ 'npm' ],
                dependencyTypesNot: [ 'type-only' ],
                moreThanOneDependencyType: true
            }
        },
        {
            name: 'only-declared-dependencies',
            severity: 'error',
            from: {},
            to: { dependencyTypes: [ 'npm-no-pkg', 'npm-unknown' ] }
        },
        {
            name: 'no-dev-dependencies-in-production',
            severity: 'error',
            from: { path: '^source/', pathNot: testFiles },
            to: {
                dependencyTypes: [ 'npm-dev' ],
                dependencyTypesNot: [ 'type-only' ],
                moreThanOneDependencyType: false
            }
        },
        {
            name: 'no-test-imports-in-production',
            severity: 'error',
            from: { pathNot: testFiles },
            to: { path: testFiles }
        }
    ],
    options: {
        doNotFollow: { path: 'node_modules' },
        tsPreCompilationDeps: true,
        tsConfig: { fileName: 'tsconfig.json' },
        combinedDependencies: true
    }
};
