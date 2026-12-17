# Changelog

## [0.3.0](https://github.com/yearofthedan/weaver/compare/weaver-v0.2.0...weaver-v0.3.0) (2026-12-17)


### ⚠ BREAKING CHANGES

* drop Vue support

### Features

* **agents:** add the Claude Code verifier definition ([957647e](https://github.com/yearofthedan/weaver/commit/957647e5ba3588e60df796e6cc4bae3b194144e7))
* **agents:** run a work advisor over this repo's sessions ([73f0815](https://github.com/yearofthedan/weaver/commit/73f081575e9731425201886ace2d1f7d5633f533))
* **cli:** reject .vue source paths with NOT_SUPPORTED ([951edd1](https://github.com/yearofthedan/weaver/commit/951edd1c7a18d96cb4af8e03ac3e59a76189d11c))
* **daemon:** add a RecordingFileSystem decorator over FileSystem ([4c047a2](https://github.com/yearofthedan/weaver/commit/4c047a2de7d5ff10de808d2101c17d2d95893c8a))
* **daemon:** add a self-write ledger to distinguish daemon writes from external edits ([18df462](https://github.com/yearofthedan/weaver/commit/18df462787edafc314f01e966c22d4ea1d181ce7))
* **daemon:** add idle diagnostic service eviction ([9d5c5f1](https://github.com/yearofthedan/weaver/commit/9d5c5f1547b86993e6fbc9f8fcb71cd96f702778))
* **daemon:** refresh one project file in the loaded ts-morph engine ([afdcb7e](https://github.com/yearofthedan/weaver/commit/afdcb7e23bbfb64b952bc37924101fb8c7248846))
* **daemon:** stop invalidating compilers on the daemon's own writes ([1009ac5](https://github.com/yearofthedan/weaver/commit/1009ac5adf55503e1e750b1f2ecdd70079137551))
* **daemon:** track the paths each self-write mutates ([2863199](https://github.com/yearofthedan/weaver/commit/28631993d11a6287564606da0cd7b272bdde9e71))
* drop Vue support ([3ea8fc6](https://github.com/yearofthedan/weaver/commit/3ea8fc68bd25bb8f5112edaca984c50a0390c822))
* **get-type-errors:** let a project-wide check answer for a named tsconfig ([3f34c2d](https://github.com/yearofthedan/weaver/commit/3f34c2ddbe0da550661d5c5d7761e9fcb5ef771f))
* **get-type-errors:** report how much of the caller's code a project-wide check covered ([98e363e](https://github.com/yearofthedan/weaver/commit/98e363e9a893b143ccca228b402e580fc2e82b52))
* **hooks:** run the commit-standards gate under both harnesses ([01c1fe8](https://github.com/yearofthedan/weaver/commit/01c1fe884945c50799d29f444a693a3200f972f9))
* **ports:** expose mtimeMs from FileSystem.stat ([5b17521](https://github.com/yearofthedan/weaver/commit/5b175217f59bb93936dab0b2d23b02b46254846d))
* **scripts:** fetch the mutation caches from CI instead of tracking them ([fdd53e1](https://github.com/yearofthedan/weaver/commit/fdd53e1fa3f276001e6f3c535f1190a7552e1e9b))
* **scripts:** surface timeouts in the mutation summary ([a4de4df](https://github.com/yearofthedan/weaver/commit/a4de4df0ce180e919b040eb1d6e453cd1be888ec))
* **ts-engine:** add a host-TypeScript diagnostic service ([c33c8a7](https://github.com/yearofthedan/weaver/commit/c33c8a7869147d08f69b1ba763767426c260061d))
* **ts-engine:** add refreshFile to the Engine interface ([89be32d](https://github.com/yearofthedan/weaver/commit/89be32d23b8e0b71dda0bb3bccfe0588f0cdf5c3))
* **ts-engine:** add set-export for declaration visibility ([2b2fbdb](https://github.com/yearofthedan/weaver/commit/2b2fbdbca1a93ac36f648ff100bcd00cebced49b))
* **vue-engine:** add a file to the Volar program on demand ([3b80e65](https://github.com/yearofthedan/weaver/commit/3b80e658b662b2cd80de589493ec327aa6b8b227))
* **vue-engine:** keep the drain from dropping a repaired dependency ([862269a](https://github.com/yearofthedan/weaver/commit/862269a54ccd0f017710ecd1e1364657ca78e383))
* **vue-engine:** repair a resolved dependency in place too ([2811cad](https://github.com/yearofthedan/weaver/commit/2811cadf96c82689c9eb137317876c7cac54fbe3))
* **vue-engine:** repair the cached Volar service in place on refreshFile ([e3265df](https://github.com/yearofthedan/weaver/commit/e3265df6ee177a50aa44e28e20f039b51c041cd4))
* **vue:** fix VolarEngine service lifecycle — invalidation, .vue post-write diagnostics, solution-style tsconfig gate ([95ddae8](https://github.com/yearofthedan/weaver/commit/95ddae8cba570c4fd709e94054e3849f7bd3c660))


### Bug Fixes

* **daemon:** keep a failing refresh from failing the dispatch ([725c2a4](https://github.com/yearofthedan/weaver/commit/725c2a4303f0d82a1ddc66db66ad38c0e452ad80))
* **daemon:** keep the ts-morph project fresh after an unchecked write ([fd9485f](https://github.com/yearofthedan/weaver/commit/fd9485f65a331bbb2a488805bea982c8fca79076))
* **daemon:** record only watched files when a directory is renamed ([6e496da](https://github.com/yearofthedan/weaver/commit/6e496da4cd954574a5da173544f7952b8f053ee3))
* **daemon:** refresh every written path before the post-write check ([a1e7232](https://github.com/yearofthedan/weaver/commit/a1e723278de191c7b9f2fb8127242f2f6aa910b0))
* **daemon:** refresh written files without discarding the diagnostic program ([3966a67](https://github.com/yearofthedan/weaver/commit/3966a67abb6a77ca1044b1659dce277c7cca7e50))
* **daemon:** route post-write diagnostics through the project engine ([706e663](https://github.com/yearofthedan/weaver/commit/706e663b8d2dc73023b7a6b1a1e467a029b0ddd7))
* **daemon:** tell a self-write from an external edit by content, not mtime ([8faf3cd](https://github.com/yearofthedan/weaver/commit/8faf3cd5dac95854250f41d2090a97d5a0e6e64e))
* **deps:** hold vitest at v4 while the Stryker runner cannot filter v5 tests ([b2d9277](https://github.com/yearofthedan/weaver/commit/b2d9277e262f3d4ecda96ac25b790fd2f87e85bd))
* **deps:** update dependency @vue/language-core to v3.3.11 ([f9711eb](https://github.com/yearofthedan/weaver/commit/f9711eb47689795d59e4afd40114363b7fa7a093))
* **deps:** update dependency chokidar to v6 ([241747f](https://github.com/yearofthedan/weaver/commit/241747f44b81d51397ad7a3938ce9e96ca74fc67))
* **deps:** update dependency chokidar to v6.0.1 ([#277](https://github.com/yearofthedan/weaver/issues/277)) ([6228ecc](https://github.com/yearofthedan/weaver/commit/6228ecc4e80ffd020b2a0c2a5255963adfad54b4))
* **deps:** update dependency commander to v15.1.0 ([4628731](https://github.com/yearofthedan/weaver/commit/4628731bd36144889f87f10ba9e4104965093454))
* **deps:** update dependency safe-regex2 to v5.1.2 ([7f42b0d](https://github.com/yearofthedan/weaver/commit/7f42b0d68e27eabd7ff994be4306ab7c9692f866))
* **deps:** update dependency zod to v4.5.2 ([96a45db](https://github.com/yearofthedan/weaver/commit/96a45db0cf591ca88728f219b10c46f794b63d0e))
* **deps:** update dependency zod to v4.5.4 ([bfe9ff1](https://github.com/yearofthedan/weaver/commit/bfe9ff1b5ec8a78c4ee7ddbb8019162478745866))
* **deps:** update dependency zod to v4.6.7 ([38a6afd](https://github.com/yearofthedan/weaver/commit/38a6afdbf61a199ac1972e85aec363c096cc9009))
* **diagnostics:** report .mts and .cts writes in the post-write check ([ee07a63](https://github.com/yearofthedan/weaver/commit/ee07a63f3d9de6bf4fe654312d27672953317292))
* **dispatcher:** seed engine discovery from the first top-level row only ([efdadc0](https://github.com/yearofthedan/weaver/commit/efdadc0ed5673b138a4870300766b324dace1341))
* **domain:** judge an existing path by its real location, not its spelling ([33ba267](https://github.com/yearofthedan/weaver/commit/33ba267548773b9fa561e878762024acc41ac44c))
* **engine:** check .vue files in post-write diagnostics ([22e4586](https://github.com/yearofthedan/weaver/commit/22e458607dc965e7384019ab264cace67dcdd9ed))
* **engine:** gate .vue post-write check on engine capability, not unconditional filter ([659627a](https://github.com/yearofthedan/weaver/commit/659627a912448e8847f288054b29a5de0563a889))
* **hooks:** gate commit prose on phrases instead of a sampled review ([5e4b32a](https://github.com/yearofthedan/weaver/commit/5e4b32ad3648c3cac09824b5aac8fb99acb7bfcd))
* **hooks:** move the commit-standards gate to commit-msg ([e7c489a](https://github.com/yearofthedan/weaver/commit/e7c489ad669787048740c5c41b5bd333bb4e6061))
* **hooks:** report every review finding instead of the first five ([2b9335d](https://github.com/yearofthedan/weaver/commit/2b9335d3908a1b62e015cdd89605ec9005d47cfa))
* **hooks:** review the commit subject line without the body ([96eadc4](https://github.com/yearofthedan/weaver/commit/96eadc42663ad2be2cd56f83551f03514a065f3b))
* **move-symbol:** drop the destination's import of the symbol it receives ([#264](https://github.com/yearofthedan/weaver/issues/264)) ([958b9fa](https://github.com/yearofthedan/weaver/commit/958b9fa1844bfe3a6903ed52af29a8fcaf442888))
* **mutation:** stop mutating test files ([8706ae6](https://github.com/yearofthedan/weaver/commit/8706ae67cbf5fdaa62d0120a1863bade91c34880))
* **plugins/vue:** follow the type-check closure past the workspace walk ([15e6c5c](https://github.com/yearofthedan/weaver/commit/15e6c5cd6772572c2c54193d5665a40a539fb0eb))
* **plugins/vue:** require real tsConfigPath/workspaceRoot for project-wide diagnostics ([640d7ff](https://github.com/yearofthedan/weaver/commit/640d7ff97ecea9abe4982ea7fb0550a4faa44f2f))
* **ports:** move a directory's whole subtree on rename ([2c8910a](https://github.com/yearofthedan/weaver/commit/2c8910aa7b493692f25c454b031871e69344fe7b))
* **replace-text:** declare the nested edit path param ([3f73cc3](https://github.com/yearofthedan/weaver/commit/3f73cc36b62ad0b56bb1cbe7b343b6c3d9bc09de))
* **replace-text:** resolve surgical edit paths against the scope root ([dd1cbc5](https://github.com/yearofthedan/weaver/commit/dd1cbc58a5233c004f86a772ba46fe8125556bb6))
* **replace-text:** write no file when a surgical edit fails validation ([e583f66](https://github.com/yearofthedan/weaver/commit/e583f66fea5913caa86d478ba48cfe4d6b598368))
* restore the .stryker-tmp ignore rule ([a367004](https://github.com/yearofthedan/weaver/commit/a367004cd2ef4a44db10027b4b6cceb08e590ccd))
* **scenarios:** give a move target one shape so the harness typechecks ([4b41780](https://github.com/yearofthedan/weaver/commit/4b417808bce0b1be3cf1667406bd5e54e100d3d5))
* **scripts:** stage cache downloads through a temp dir ([cc82fe3](https://github.com/yearofthedan/weaver/commit/cc82fe3e5779e3b2793cf530e2f60672b42bc04c))
* **test:** let Stryker reach tests that live beside test helpers ([022d316](https://github.com/yearofthedan/weaver/commit/022d31671e69031c756f573c4c2b4396accb3e49))
* **test:** reach the tests the Stryker lane's exclude was hiding ([4cd668e](https://github.com/yearofthedan/weaver/commit/4cd668ee136605cce75003309efb358af4b52e8c))
* **test:** run the mutation lane with the same per-test cleanup ([0cd66db](https://github.com/yearofthedan/weaver/commit/0cd66db1f3efa7dc6f34465ff43fe56ed89d3adc))
* **ts-engine:** compute the type-check closure in the shared module ([4988c8c](https://github.com/yearofthedan/weaver/commit/4988c8cd4d90b3349959e0b947344132a51ef30f))
* **ts-engine:** drop the unused compilerOptions param on buildCompilerHost ([a629937](https://github.com/yearofthedan/weaver/commit/a629937c166407b0bb460d2d1e68c18aeab126a9))
* **ts-engine:** evict a retained parse where the write is observed ([110d3fd](https://github.com/yearofthedan/weaver/commit/110d3fd000793616e3684f9c243b8d091eeb8c51))
* **ts-engine:** evict a written file from every program that parsed it ([35d7417](https://github.com/yearofthedan/weaver/commit/35d7417f1a22e73b5e24954bbf52ea354cd8fde7))
* **ts-engine:** evict the moved file's retained diagnostic parse ([d8d7964](https://github.com/yearofthedan/weaver/commit/d8d796453a49ee036ad3f83d85ae06ecfda8f76b))
* **ts-engine:** evict the moved parse for directory moves too ([0c578f4](https://github.com/yearofthedan/weaver/commit/0c578f4c6c0d22de7f1d800b80e04d4d8d2930c3))
* **ts-engine:** fix diagnostic-service test fake after Program-based rewrite ([6d0c8bc](https://github.com/yearofthedan/weaver/commit/6d0c8bc7bd3c2c698a70099196950531bc787db9))
* **ts-engine:** give the diagnostic parse cache its own lifetime ([c71b3a9](https://github.com/yearofthedan/weaver/commit/c71b3a9b1f6e57a72a4e6687058a320ea87dd8e2))
* **ts-engine:** keep a byte-order mark at byte 0 when move-symbol adds an import ([57f2f1c](https://github.com/yearofthedan/weaver/commit/57f2f1c268722b5bca228f2bd53a7c2301067eb8))
* **ts-engine:** let the parse cache decide what a write invalidates ([72aab58](https://github.com/yearofthedan/weaver/commit/72aab5856d8a900804edf15253c8b96b9c28dddd))
* **ts-engine:** route get-type-errors through the host diagnostic service ([92a3d6a](https://github.com/yearofthedan/weaver/commit/92a3d6a64840c11d2b0d86e470632e88db99603c))
* **ts-engine:** route move-symbol and remove-importers writes through the FileSystem port ([2df624d](https://github.com/yearofthedan/weaver/commit/2df624db97ab7f45ac7a215bd1efa95b1d50bf73))
* **ts-engine:** scope project-wide diagnostics to the tsconfig program ([97ee3bf](https://github.com/yearofthedan/weaver/commit/97ee3bf119a2388447c55422114bae131f219cb7))
* **ts-engine:** skip program-excluded files in project-wide type check ([dbfd164](https://github.com/yearofthedan/weaver/commit/dbfd16450ecd53a40d60f4107153d223e290fd71))
* **ts-project:** detect Vue projects behind solution-style root tsconfigs ([b82ff86](https://github.com/yearofthedan/weaver/commit/b82ff86d75d026b0692f0977a173ce3c351613c6))
* **utils:** resolve path params declared inside an array ([e44d19f](https://github.com/yearofthedan/weaver/commit/e44d19fc12e4d05f3da13bc3d1083ff0abbf95f7))
* **vue-engine:** check a .ts file the Volar program did not hold ([2c0834d](https://github.com/yearofthedan/weaver/commit/2c0834dd37d39eb0e19031ee1199d061c557a171))
* **vue-engine:** check a .vue file the Volar program did not hold ([5116ee5](https://github.com/yearofthedan/weaver/commit/5116ee59291e7d22de07db04891a9a7e88651abb))
* **vue-engine:** close the registration helper's contract holes ([d91e81f](https://github.com/yearofthedan/weaver/commit/d91e81f937eee307ec3bca9b9db60008e75d686a))
* **vue-engine:** delete all no-tsconfig cache entries on invalidateService ([ee1ec0c](https://github.com/yearofthedan/weaver/commit/ee1ec0c5c092b30b9685bdc39275d34ec89df4d1))
* **vue-engine:** follow aliased SFC imports through a moved file ([50ac5ae](https://github.com/yearofthedan/weaver/commit/50ac5aec9714fbe26a657df411460bfdc8cb9f62))
* **vue-engine:** hold the built set still and drop a double version bump ([0274200](https://github.com/yearofthedan/weaver/commit/0274200fb57e0046111ffb2fab236b79d8ade72e))
* **vue-engine:** keep a query-time add out of the project-wide checked count ([a467610](https://github.com/yearofthedan/weaver/commit/a467610aa2a4e7fc29755fe39bf2ddca12adc47d))
* **vue-engine:** keep a query-time add out of the project-wide scope ([b724830](https://github.com/yearofthedan/weaver/commit/b724830f38e4ad67b6755b309636f7af2932c375))
* **vue-engine:** let the .vue own its virtual name when a real file holds it ([6a690e0](https://github.com/yearofthedan/weaver/commit/6a690e004ece43541944e2540a32a5282020ab2c))
* **vue-engine:** read the script registry the resolution helper already has ([6ea3563](https://github.com/yearofthedan/weaver/commit/6ea3563d0de7ced6b1a8dfcfac33909cf7b4e207))
* **vue-engine:** rebuild only for a path a Volar program can hold ([4bc831d](https://github.com/yearofthedan/weaver/commit/4bc831dcb629580547fcc488b51df7816574eecb))
* **vue-engine:** report the closure as a project-wide check's scope ([fdae0bb](https://github.com/yearofthedan/weaver/commit/fdae0bb5ea807d07d94104bf66b0d3d6e9a6a252))
* **vue-engine:** resolve a .vue import outside the service's seeds ([0ecb093](https://github.com/yearofthedan/weaver/commit/0ecb093aafcbd84b76a0aab2fa5e01992ba44591))
* **vue:** apply the TypeScript path's specifier rule instead of a copy ([f3bd1b4](https://github.com/yearofthedan/weaver/commit/f3bd1b4e29703c0db41f50f4e4b46655b3c9361b))
* **vue:** clear a deleted file's script registration ([9f73dfa](https://github.com/yearofthedan/weaver/commit/9f73dfae3d05945734670972f0d09a3d40ceef7a))
* **vue:** declare case-sensitive file names on the Volar host ([07c6f6d](https://github.com/yearofthedan/weaver/commit/07c6f6d602cbe97d56be92fa050a3b6a36314b34))
* **vue:** let the engine decide which written paths it holds ([f6d0b06](https://github.com/yearofthedan/weaver/commit/f6d0b06d6f35666dafea5d5865f3b4e742abcb36))
* **vue:** refresh one file inside Volar's retained service ([dc217e1](https://github.com/yearofthedan/weaver/commit/dc217e165958bf405de137bebf60d85c5565cd6c))
* **vue:** repair one written file in Volar's cached service ([23b4eb6](https://github.com/yearofthedan/weaver/commit/23b4eb6a099eeaa41c204105efcc86df9982a99e))
* **vue:** report the same project-wide file set whichever engine answers ([94c4e9a](https://github.com/yearofthedan/weaver/commit/94c4e9afc9378abbd18b4205084dd78b4bc9b515))
* **vue:** route project-wide getTypeErrors through Volar for .ts too ([462d1d6](https://github.com/yearofthedan/weaver/commit/462d1d6963af5973bd4fd4762d00e91834807caa))
* **vue:** route single-file .ts/.tsx getTypeErrors through Volar ([d230708](https://github.com/yearofthedan/weaver/commit/d230708a5d8529aad37f25f3880adb0f836a5fe3))
* **vue:** scope project-wide diagnostics to the tsconfig program ([1cc8ad2](https://github.com/yearofthedan/weaver/commit/1cc8ad259448e51ae8c245f8414aa8a749391d94))
* **vue:** serve .mts and .cts to the Volar service, and keep it out of non-source writes ([11b7f9e](https://github.com/yearofthedan/weaver/commit/11b7f9e928b1dd222b386549b01bc3a4df6ae933))
* **vue:** skip a written path the Volar program does not hold ([29f8355](https://github.com/yearofthedan/weaver/commit/29f835508b17b0822e679b850e44462be7fd641b))
* **vue:** stop the SFC scan repointing imports it should leave alone ([fd4122b](https://github.com/yearofthedan/weaver/commit/fd4122b58eb4846926da425db26e34b67513af94))


### Performance Improvements

* **daemon:** refresh every modified file before querying any of them ([4bca90a](https://github.com/yearofthedan/weaver/commit/4bca90aba8eaad0eacf8e4bc4750fe131e0d6e4b))
* **mutation:** raise the src lane concurrency to 4 ([ddad029](https://github.com/yearofthedan/weaver/commit/ddad029002808d1fb9ac61a4e46a58879a68ae35))
* **vue:** skip the reread when disk text matches the text held ([c772305](https://github.com/yearofthedan/weaver/commit/c77230509e39236dd340050a5ca984c0cbd0e290))

## [0.2.0](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.13...weaver-v0.2.0) (2026-12-06)


### ⚠ BREAKING CHANGES

* drop Vue support

### Features

* **agents:** run a work advisor over this repo's sessions ([a353352](https://github.com/yearofthedan/weaver/commit/a353352a3eccbc89f659671b697b5ab495f601be))
* **cli:** reject .vue source paths with NOT_SUPPORTED ([0210475](https://github.com/yearofthedan/weaver/commit/02104752ca7685ee64b6ad81f86b879d3126594e))
* drop Vue support ([82e434c](https://github.com/yearofthedan/weaver/commit/82e434c25a9a3b10e08a04a6d25eaa4ebf7da321))


### Bug Fixes

* **deps:** update dependency commander to v15.1.0 ([0181056](https://github.com/yearofthedan/weaver/commit/0181056ffb357d34bebcefbf6d3180e18689e0aa))
* **hooks:** gate commit prose on phrases instead of a sampled review ([b67e30c](https://github.com/yearofthedan/weaver/commit/b67e30c5cdcb6d1bcf9ae38314f6e3a6b71f7426))

## [0.1.13](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.12...weaver-v0.1.13) (2026-10-25)


### Features

* **agents:** add the Claude Code verifier definition ([4996914](https://github.com/yearofthedan/weaver/commit/499691406050828092ca540bf07a4538a08e106a))
* **hooks:** run the commit-standards gate under both harnesses ([6a54d8e](https://github.com/yearofthedan/weaver/commit/6a54d8e01c179776d395ca17d86cf8c1a99ad0b2))
* **vue-engine:** add a file to the Volar program on demand ([80fcf39](https://github.com/yearofthedan/weaver/commit/80fcf3945c67a90a4d9c31034b23616eb517fad6))
* **vue-engine:** keep the drain from dropping a repaired dependency ([00db181](https://github.com/yearofthedan/weaver/commit/00db181242a4427d1d54b1f9c2fedec4ae933029))
* **vue-engine:** repair a resolved dependency in place too ([40da362](https://github.com/yearofthedan/weaver/commit/40da362c9501009b49edca2fd2acdfa17b66b43a))
* **vue-engine:** repair the cached Volar service in place on refreshFile ([30a76b1](https://github.com/yearofthedan/weaver/commit/30a76b1adae168c9cbda99f17e49ec0ff099ecbd))


### Bug Fixes

* **daemon:** keep a failing refresh from failing the dispatch ([8d39688](https://github.com/yearofthedan/weaver/commit/8d3968840ec16f4c62598c91745be4e15e3fcc5e))
* **daemon:** refresh every written path before the post-write check ([fb37603](https://github.com/yearofthedan/weaver/commit/fb376038e654a362cbaf9982150ebbaa76a62e8a))
* **deps:** hold vitest at v4 while the Stryker runner cannot filter v5 tests ([37449f9](https://github.com/yearofthedan/weaver/commit/37449f972ff592dffcd0fe0bd704ee19035a56e4))
* **deps:** update dependency chokidar to v6 ([7183efd](https://github.com/yearofthedan/weaver/commit/7183efdf762938f2b8b602f19aec386c3cff3dea))
* **deps:** update dependency safe-regex2 to v5.1.2 ([598a21c](https://github.com/yearofthedan/weaver/commit/598a21cf45f6a46fc5e731a5248bcbb34007aa03))
* **deps:** update dependency zod to v4.6.7 ([fbde5ae](https://github.com/yearofthedan/weaver/commit/fbde5ae321baf577097dc94d99f16fe2b27e1ab9))
* **diagnostics:** report .mts and .cts writes in the post-write check ([29cf2c0](https://github.com/yearofthedan/weaver/commit/29cf2c0af8d3d9009c77ad7b740c341fb237f4c1))
* **dispatcher:** seed engine discovery from the first top-level row only ([7de79c5](https://github.com/yearofthedan/weaver/commit/7de79c52fc3b9c71bc3e11f0815cbbd2fd0d5752))
* **domain:** judge an existing path by its real location, not its spelling ([16ff660](https://github.com/yearofthedan/weaver/commit/16ff660d7d6f06ce5ccc56fb3e2081db5ab48956))
* **hooks:** move the commit-standards gate to commit-msg ([eae7433](https://github.com/yearofthedan/weaver/commit/eae74337196ae7dfa35ce2a8a676da2e6657c037))
* **hooks:** report every review finding instead of the first five ([7b0129e](https://github.com/yearofthedan/weaver/commit/7b0129e54d1acfce47a9f5e1b282467f09ec4460))
* **hooks:** review the commit subject line without the body ([b9d73f7](https://github.com/yearofthedan/weaver/commit/b9d73f7ed8f233f0ab2905e7d6747a2908137a7b))
* **replace-text:** declare the nested edit path param ([e98708e](https://github.com/yearofthedan/weaver/commit/e98708ed472283d6dadf35ad5bc8cbb07bc0a626))
* **replace-text:** resolve surgical edit paths against the scope root ([c88bb0a](https://github.com/yearofthedan/weaver/commit/c88bb0af6fb3f4e47b071ab9a3008c56f29fb4f4))
* **utils:** resolve path params declared inside an array ([e53732a](https://github.com/yearofthedan/weaver/commit/e53732a5e73e3d045b201eee52a6dd983f0b5549))
* **vue-engine:** check a .ts file the Volar program did not hold ([af326b0](https://github.com/yearofthedan/weaver/commit/af326b0fd531b606fdad96d97e2102379736e5b3))
* **vue-engine:** check a .vue file the Volar program did not hold ([9bf1ed7](https://github.com/yearofthedan/weaver/commit/9bf1ed7ed46b8f24e2e665813e5058e11adbacb5))
* **vue-engine:** close the registration helper's contract holes ([50f7e97](https://github.com/yearofthedan/weaver/commit/50f7e97fa62aef8d358391653e3d6ea7a77c0faa))
* **vue-engine:** hold the built set still and drop a double version bump ([3fca62f](https://github.com/yearofthedan/weaver/commit/3fca62fa68997a86a9c9fd80f2a890f1ad518754))
* **vue-engine:** keep a query-time add out of the project-wide checked count ([d027dfa](https://github.com/yearofthedan/weaver/commit/d027dfa3f5d35a61af6d752ff9548776cf515f3f))
* **vue-engine:** keep a query-time add out of the project-wide scope ([9ed578c](https://github.com/yearofthedan/weaver/commit/9ed578cc04828f4bc00460671c144964d0c0f93e))
* **vue-engine:** let the .vue own its virtual name when a real file holds it ([c998db6](https://github.com/yearofthedan/weaver/commit/c998db6a7af7d65b8a0a043489617a5d41626182))
* **vue-engine:** read the script registry the resolution helper already has ([628d805](https://github.com/yearofthedan/weaver/commit/628d8056e4741a3fc893c699bc7868f79474038b))
* **vue-engine:** rebuild only for a path a Volar program can hold ([8bda6eb](https://github.com/yearofthedan/weaver/commit/8bda6eba4265ad196bce81c7db52d917c5e60ff0))
* **vue-engine:** report the closure as a project-wide check's scope ([f03c189](https://github.com/yearofthedan/weaver/commit/f03c18932c2b4d421090d7b1fa35bc693f2eab6b))
* **vue-engine:** resolve a .vue import outside the service's seeds ([097d8b9](https://github.com/yearofthedan/weaver/commit/097d8b9d3f391da1995302cae6a061526630195d))
* **vue:** clear a deleted file's script registration ([721bb01](https://github.com/yearofthedan/weaver/commit/721bb01ba613d995f84450e513f12eed5f560fd3))
* **vue:** let the engine decide which written paths it holds ([5390b1d](https://github.com/yearofthedan/weaver/commit/5390b1de0240e4a6ecd9456952eac249510bbfa2))
* **vue:** refresh one file inside Volar's retained service ([cd7c990](https://github.com/yearofthedan/weaver/commit/cd7c990e3a876e6293899060399a63a7d0232aaa))
* **vue:** repair one written file in Volar's cached service ([b7d8372](https://github.com/yearofthedan/weaver/commit/b7d83721bbc40e84e4f05d347307a5c4206f6e4c))
* **vue:** serve .mts and .cts to the Volar service, and keep it out of non-source writes ([bce8ddc](https://github.com/yearofthedan/weaver/commit/bce8ddce278828b615d321a81e1f8d192c222b9e))
* **vue:** skip a written path the Volar program does not hold ([0ef2911](https://github.com/yearofthedan/weaver/commit/0ef2911db24c6f33c79cb9bb534c50b7499fdc49))


### Performance Improvements

* **vue:** skip the reread when disk text matches the text held ([218c020](https://github.com/yearofthedan/weaver/commit/218c02052a1241c1c781ed46c6663c01f6e9b810))

## [0.1.12](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.11...weaver-v0.1.12) (2026-09-12)


### Features

* **daemon:** add idle diagnostic service eviction ([8568637](https://github.com/yearofthedan/weaver/commit/85686379170383bda5788551f2910d7ae60e5a18))
* **daemon:** refresh one project file in the loaded ts-morph engine ([3db99d3](https://github.com/yearofthedan/weaver/commit/3db99d378c7eb71b7d020a3ad45f10ca5bd715dc))
* **daemon:** track the paths each self-write mutates ([f6621cc](https://github.com/yearofthedan/weaver/commit/f6621cc26a988c7a824282919b01fb5ef1e73b6c))
* **get-type-errors:** let a project-wide check answer for a named tsconfig ([703c6bb](https://github.com/yearofthedan/weaver/commit/703c6bb6588019174e9643822b0a2c752c18e6e7))
* **get-type-errors:** report how much of the caller's code a project-wide check covered ([53e6c5d](https://github.com/yearofthedan/weaver/commit/53e6c5da6c768cacab156c100c0a70a0caf7c3ed))
* **scripts:** fetch the mutation caches from CI instead of tracking them ([48fe4dd](https://github.com/yearofthedan/weaver/commit/48fe4dddd05ccd4b4856aee76280cfe1b2bfdc3c))
* **scripts:** surface timeouts in the mutation summary ([50c9f74](https://github.com/yearofthedan/weaver/commit/50c9f74c92daf280418c26394c358e5af7d0d5d9))
* **ts-engine:** add a host-TypeScript diagnostic service ([78400ed](https://github.com/yearofthedan/weaver/commit/78400edb79d358cbe6ae7fefb69e0eb1dfb5561d))
* **vue:** fix VolarEngine service lifecycle — invalidation, .vue post-write diagnostics, solution-style tsconfig gate ([3570474](https://github.com/yearofthedan/weaver/commit/3570474b4209446f3372e72570eacf7756fb9636))


### Bug Fixes

* **daemon:** keep the ts-morph project fresh after an unchecked write ([e9125f0](https://github.com/yearofthedan/weaver/commit/e9125f00596730a37514073176cbe1e9d97c9fde))
* **daemon:** refresh written files without discarding the diagnostic program ([a96ed5e](https://github.com/yearofthedan/weaver/commit/a96ed5e7d2dc456417a120cb14107bd5f87aa184))
* **engine:** check .vue files in post-write diagnostics ([422fcec](https://github.com/yearofthedan/weaver/commit/422fcecd6f3bc1b424081e1f9b60e27beb751c59))
* **engine:** gate .vue post-write check on engine capability, not unconditional filter ([08bc1c8](https://github.com/yearofthedan/weaver/commit/08bc1c885971d3903c824fe24e091a6122f3f0c5))
* **mutation:** stop mutating test files ([440a17f](https://github.com/yearofthedan/weaver/commit/440a17f1a5628ca4ee4380191b4dae9b3cbf6d31))
* **plugins/vue:** follow the type-check closure past the workspace walk ([f63ac9c](https://github.com/yearofthedan/weaver/commit/f63ac9c2049889cb06e66042c5ccf123b5daf92b))
* **plugins/vue:** require real tsConfigPath/workspaceRoot for project-wide diagnostics ([95dbab1](https://github.com/yearofthedan/weaver/commit/95dbab1c54638c962bb123e326f3937fd49a7619))
* restore the .stryker-tmp ignore rule ([99ee50c](https://github.com/yearofthedan/weaver/commit/99ee50cb1c703b42c8eff4387b04265617b4a0d4))
* **scripts:** stage cache downloads through a temp dir ([0259f4d](https://github.com/yearofthedan/weaver/commit/0259f4d4750e7d3f6b16059116d5162d96e689dc))
* **ts-engine:** compute the type-check closure in the shared module ([f251950](https://github.com/yearofthedan/weaver/commit/f2519506fea0a5f6e0ac5c333dd690bef4be362a))
* **ts-engine:** drop the unused compilerOptions param on buildCompilerHost ([5c7e93d](https://github.com/yearofthedan/weaver/commit/5c7e93dd3f5a8d7721396c5d56142ca8ca4cf107))
* **ts-engine:** evict a retained parse where the write is observed ([408d66a](https://github.com/yearofthedan/weaver/commit/408d66a3a40f568ad4043b9b120f82338d467318))
* **ts-engine:** evict a written file from every program that parsed it ([dff5687](https://github.com/yearofthedan/weaver/commit/dff568735a57184dce28dcb9b991d2c689eec2bc))
* **ts-engine:** evict the moved file's retained diagnostic parse ([dc28291](https://github.com/yearofthedan/weaver/commit/dc28291ab9268a9fe70984001b20c9b4d929d5c7))
* **ts-engine:** evict the moved parse for directory moves too ([7547083](https://github.com/yearofthedan/weaver/commit/7547083c60d16adaf269683d7af118a065dea107))
* **ts-engine:** fix diagnostic-service test fake after Program-based rewrite ([28114f3](https://github.com/yearofthedan/weaver/commit/28114f3ffde83c89a6c22eee813214b837f3c5ee))
* **ts-engine:** give the diagnostic parse cache its own lifetime ([222348b](https://github.com/yearofthedan/weaver/commit/222348b25a4cae9a72bb7790b0d2de33eebfdd44))
* **ts-engine:** let the parse cache decide what a write invalidates ([41dcfac](https://github.com/yearofthedan/weaver/commit/41dcfac453e6ff5caa6d749c8ca4fdfaf1f9cf16))
* **ts-engine:** route get-type-errors through the host diagnostic service ([a9f1478](https://github.com/yearofthedan/weaver/commit/a9f14789f82311bd9a36ad5c55aafe113d36ae96))
* **ts-engine:** scope project-wide diagnostics to the tsconfig program ([c35ca49](https://github.com/yearofthedan/weaver/commit/c35ca4991ecc654848bfaef9fd81c26e878cf75b))
* **ts-project:** detect Vue projects behind solution-style root tsconfigs ([e982bc8](https://github.com/yearofthedan/weaver/commit/e982bc8ce932376d6df34b0125b5688d8af8fb41))
* **vue-engine:** delete all no-tsconfig cache entries on invalidateService ([ea5d3ba](https://github.com/yearofthedan/weaver/commit/ea5d3ba8cb53d58bf5fe5fc59084bc11760557c8))
* **vue:** declare case-sensitive file names on the Volar host ([7f1212f](https://github.com/yearofthedan/weaver/commit/7f1212f70d4f6889870e98b4373dfa407e5f9e63))
* **vue:** scope project-wide diagnostics to the tsconfig program ([52b3160](https://github.com/yearofthedan/weaver/commit/52b3160ee1b6059da6f61829ddd0732387bdac70))


### Performance Improvements

* **mutation:** raise the src lane concurrency to 4 ([e39e142](https://github.com/yearofthedan/weaver/commit/e39e1427206e2d766e48d6bdc236d52447461123))

## [0.1.11](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.10...weaver-v0.1.11) (2026-09-03)


### Features

* **daemon:** add a RecordingFileSystem decorator over FileSystem ([5971751](https://github.com/yearofthedan/weaver/commit/597175168e76e28f24f0d45f2b072ddea4ee20d4))
* **daemon:** add a self-write ledger to distinguish daemon writes from external edits ([ae5eec6](https://github.com/yearofthedan/weaver/commit/ae5eec632ef7a73d8f3b359f5e3ad91a18acba6c))
* **daemon:** stop invalidating compilers on the daemon's own writes ([37120ce](https://github.com/yearofthedan/weaver/commit/37120cedff27e13cbe6383889586ff5c433a7d11))
* **ports:** expose mtimeMs from FileSystem.stat ([f1683ee](https://github.com/yearofthedan/weaver/commit/f1683eec971cf0a0c10a987fe63f7792ff814936))
* **ts-engine:** add refreshFile to the Engine interface ([efef711](https://github.com/yearofthedan/weaver/commit/efef711bfd0f02264f4f2ca365cea60dcf90fef9))
* **ts-engine:** add set-export for declaration visibility ([aa93372](https://github.com/yearofthedan/weaver/commit/aa93372c50d0b7bb8a2b632b9f475d7533f6f73c))


### Bug Fixes

* **daemon:** route post-write diagnostics through the project engine ([32692a8](https://github.com/yearofthedan/weaver/commit/32692a877a9948e2e7008e353146191e56097119))
* **deps:** update dependency @vue/language-core to v3.3.11 ([867c692](https://github.com/yearofthedan/weaver/commit/867c6927af695fd9409b524002dda17ae5c6599e))
* **deps:** update dependency zod to v4.5.2 ([8ef6119](https://github.com/yearofthedan/weaver/commit/8ef6119b4ae56c40d3b5c5dbc8a0acb097f7846b))
* **deps:** update dependency zod to v4.5.4 ([0e221c2](https://github.com/yearofthedan/weaver/commit/0e221c2d4aee41649817da8984ff4e030ddc5669))
* **ports:** move a directory's whole subtree on rename ([ab8dcaa](https://github.com/yearofthedan/weaver/commit/ab8dcaa8fb5e170fb18386331ba3d2c61151586b))
* **scenarios:** give a move target one shape so the harness typechecks ([7f83306](https://github.com/yearofthedan/weaver/commit/7f833062f78c7ab3f1b6d55b0de0da34c20ce18e))
* **test:** let Stryker reach tests that live beside test helpers ([a199a5e](https://github.com/yearofthedan/weaver/commit/a199a5e01054add1c5094a6ef101b0d179f22ee5))
* **test:** reach the tests the Stryker lane's exclude was hiding ([6bef13c](https://github.com/yearofthedan/weaver/commit/6bef13c6422557e8128789e05141dbc7e2753f91))
* **test:** run the mutation lane with the same per-test cleanup ([d21011d](https://github.com/yearofthedan/weaver/commit/d21011d4932a7c6e3a217363bde0f5b35eb07230))
* **ts-engine:** keep a byte-order mark at byte 0 when move-symbol adds an import ([aa6cda5](https://github.com/yearofthedan/weaver/commit/aa6cda53e4f7bc20b40f2d93b679a8afad34f193))
* **ts-engine:** route move-symbol and remove-importers writes through the FileSystem port ([6cafcb9](https://github.com/yearofthedan/weaver/commit/6cafcb9612e8943ef295ea202f7eb9e324da88b4))
* **ts-engine:** skip program-excluded files in project-wide type check ([e59e37f](https://github.com/yearofthedan/weaver/commit/e59e37f9807bebac697bcc3dcdb54cc3685c2f5f))
* **vue-engine:** follow aliased SFC imports through a moved file ([324e033](https://github.com/yearofthedan/weaver/commit/324e033a32ebf2fea8b1df7cf1063fd97b50c9ff))
* **vue:** apply the TypeScript path's specifier rule instead of a copy ([ad16042](https://github.com/yearofthedan/weaver/commit/ad160427b772cb0cee2674a79bd89096083d3a29))
* **vue:** report the same project-wide file set whichever engine answers ([f9a5cd8](https://github.com/yearofthedan/weaver/commit/f9a5cd8b034d739b32ff6062d0681197fa835e02))
* **vue:** route project-wide getTypeErrors through Volar for .ts too ([574ec65](https://github.com/yearofthedan/weaver/commit/574ec65f62938216ffaf68538925c39a5d1c2d0a))
* **vue:** route single-file .ts/.tsx getTypeErrors through Volar ([2c992cb](https://github.com/yearofthedan/weaver/commit/2c992cb1377a66ef30966735e8bb46d749c17ff4))
* **vue:** stop the SFC scan repointing imports it should leave alone ([7eb660f](https://github.com/yearofthedan/weaver/commit/7eb660faf26c228a7c2b6138429488d9cc748d76))


### Performance Improvements

* **daemon:** refresh every modified file before querying any of them ([f292219](https://github.com/yearofthedan/weaver/commit/f292219a331716b594b74259e5345f3308f2d1fe))

## [0.1.10](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.9...weaver-v0.1.10) (2026-08-27)


### Features

* **eval:** add a real-host tool-use policy arm behind a flag ([8778d66](https://github.com/yearofthedan/weaver/commit/8778d669415484e33a739a15753333f9ab87dd3c))


### Bug Fixes

* **daemon:** guard the socket write against unserialisable responses ([d16dd2f](https://github.com/yearofthedan/weaver/commit/d16dd2f5d27c06bf3544102cfd7007c45dcb5d81))
* **daemon:** make dispatchRequest total so failures return, not throw ([2e63350](https://github.com/yearofthedan/weaver/commit/2e633503829527a76ab5c8bcbaf54f790b4b0bfa))
* **daemon:** route getTypeErrors to the correct engine in Vue projects ([dc3342f](https://github.com/yearofthedan/weaver/commit/dc3342f1f1b18b98a42d67af153dc4076b560b0b))
* **eval:** surface provider errors returned with a 200 status ([fc08004](https://github.com/yearofthedan/weaver/commit/fc08004851dd1e5948633e20329c6c2e6db54b9d))
* **replaceText:** remove dead empty-match branch, cover pattern-mode validation gaps ([613be9e](https://github.com/yearofthedan/weaver/commit/613be9e3a5ce2e2ec701f7426b82f5b98965d3ad))
* **schema:** reject glob/excludeGlob combined with edits in replace-text ([b971821](https://github.com/yearofthedan/weaver/commit/b9718218ecb1134c032859e0e45a4c802f003e98))

## [0.1.9](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.8...weaver-v0.1.9) (2026-08-09)


### Features

* **eval:** add classifySkillReach to distinguish load from tool-style skill reach ([9b5acda](https://github.com/yearofthedan/weaver/commit/9b5acda6c39156ccbefd33b8cfa35d3ed9f1d309))
* **eval:** add pnpm eval:gate to run the gate across every roster model ([5b63f1d](https://github.com/yearofthedan/weaver/commit/5b63f1d3c90f7d53aba1433f6fa5664695f018c8))
* **eval:** add rate-gate escalation and verdict arithmetic ([9450c8a](https://github.com/yearofthedan/weaver/commit/9450c8a905b94a73be1f7a83d4dcbad58ad96b4e))
* **eval:** add the gating model roster ([90959e4](https://github.com/yearofthedan/weaver/commit/90959e40a187487a39ba303f9acdfbd281f0942f))
* **eval:** add TrialOutcome classification and OutcomeTally aggregation ([6ebe3b8](https://github.com/yearofthedan/weaver/commit/6ebe3b86bb2863b167382610bfd5d61c9ce2e1a9))
* **eval:** add WEAVER_EVAL_CLEAN to drop momentum turns ([6900633](https://github.com/yearofthedan/weaver/commit/69006339e1cb272bc35498d77679b9a9b28ad85b))
* **eval:** cap demotions per model and record today's accepted reds ([2cfd175](https://github.com/yearofthedan/weaver/commit/2cfd175d128d188e7db9ed084e0b53aa62bb4561))
* **eval:** extract the boundary gating decision into verdict.ts ([322f21a](https://github.com/yearofthedan/weaver/commit/322f21a6a2b2bdff52bf955b8aa0c7d685d0e647))
* **eval:** fold case table into a discriminated exposure union ([8d53992](https://github.com/yearofthedan/weaver/commit/8d539927328f394521c63772405ac2ed6a31df34))
* **eval:** omit temperature from the request body by default ([abf75fb](https://github.com/yearofthedan/weaver/commit/abf75fb80c831ff12f98f3825bb0058896bfece6))
* **eval:** print a run header naming model, trials, temperature, clean-mode ([3a3fcaf](https://github.com/yearofthedan/weaver/commit/3a3fcaf23c295438d0fbb3ec9c505f80b7ce9b29))
* **eval:** recognize tool-style skill reaches in the trigger lane ([0ae6746](https://github.com/yearofthedan/weaver/commit/0ae6746ae8b69bb3d8804975c424baee3dfd0cfc))
* **eval:** record a tool-style skill reach as a loaded, navigation-only call ([b24ace1](https://github.com/yearofthedan/weaver/commit/b24ace11f7b95f991d8457b461f28fdd7ffb55b9))
* **eval:** report the outcome composition in the trigger lane ([2e5ac66](https://github.com/yearofthedan/weaver/commit/2e5ac66c7aa4e06ea4952cf15507efdf65a504ab))
* **eval:** restore 3-turn pressure to the folded front-loaded cases ([da79762](https://github.com/yearofthedan/weaver/commit/da797620a2b62256e6c262d114e509abd5a350cf))
* **eval:** scope observational markers to the models they name ([b9c07c6](https://github.com/yearofthedan/weaver/commit/b9c07c60625ac947fca0ca044e8527fbed9087a2))
* **eval:** track and print OpenRouter cost per run ([449d61a](https://github.com/yearofthedan/weaver/commit/449d61ac9a47084e1cc93ce661233ba43710334e))
* **eval:** unify trial assembly and tighten the args gate across exposures ([ef7c816](https://github.com/yearofthedan/weaver/commit/ef7c81661a6d26a75027c2c0af65a61d8170b753))
* **eval:** wire the sampled rate gate into one lane and retire the split name ([3063feb](https://github.com/yearofthedan/weaver/commit/3063feb593972ee03ee130edd7dc546625f6e4c0))
* **file-walk:** support excludeGlob in walkWorkspaceFiles ([8d60016](https://github.com/yearofthedan/weaver/commit/8d6001633cb40a3a1a9c711a8dade7ae1fea476f))
* **protocol:** wire excludeGlob through schema and dispatcher ([d99ae2a](https://github.com/yearofthedan/weaver/commit/d99ae2ae117f00a89d9fe5473e6941cf8b3ef8be))
* **skills:** state that weaver is an installed package run from the shell ([28edd3e](https://github.com/yearofthedan/weaver/commit/28edd3ebb32675d8eea678b6f2eab2fbe155fb51))
* **utils:** add resetDiscoveryCaches for per-dispatch cache reset ([4d68a84](https://github.com/yearofthedan/weaver/commit/4d68a8438cf4ce04b0d2f7e2789709ad5b9b5821))


### Bug Fixes

* **build:** link the weaver self-dependency instead of copying it ([2eea3bb](https://github.com/yearofthedan/weaver/commit/2eea3bb7bc11999c9b89cb749126963e4bcac89e))
* **cli:** read --version from package.json instead of a hardcoded literal ([392a81e](https://github.com/yearofthedan/weaver/commit/392a81e2d90d26fea5e5ebe6660c8866b91a8ba0))
* **daemon:** reset discovery caches at the start of each dispatch ([2e65916](https://github.com/yearofthedan/weaver/commit/2e6591680c6dd432166c42c1a3c1a9a8a4d19533))
* **daemon:** reuse a daemon only when it runs the build on disk ([bb1647c](https://github.com/yearofthedan/weaver/commit/bb1647c4dc610e02fc152b093b678e6749e7c115))
* **daemon:** watch .vue files unconditionally so late-adopted Vue projects stay fresh ([a245423](https://github.com/yearofthedan/weaver/commit/a24542358ff183b7edc8cbae7e34e329dafc04e6))
* **deps:** update dependency @vue/language-core to v3.3.9 ([4dc21ce](https://github.com/yearofthedan/weaver/commit/4dc21ce7c76f831a751e58d4ff5fb34ba722347e))
* **eval:** alarm when a case ran no trials at all ([e677d35](https://github.com/yearofthedan/weaver/commit/e677d352ff1762ac1884caf589701df8e75186e2))
* **eval:** drop own-file inspect step from pressured-buried-rename ([1ff4073](https://github.com/yearofthedan/weaver/commit/1ff40733f4e830634bef8ae990a6376413e09c5a))
* **eval:** escalate a case that clears the floor but isn't a clean sweep ([03928f2](https://github.com/yearofthedan/weaver/commit/03928f265f600a7c45cb529c0e21ab0d0af1d57c))
* **eval:** reject a non-numeric trial-count override before it reaches the child ([590345a](https://github.com/yearofthedan/weaver/commit/590345a7cec9a775e96faf6f4161727a0587e71f))
* **eval:** stop sourcing WEAVER_EVAL_MODEL from .env ([19665cf](https://github.com/yearofthedan/weaver/commit/19665cf45903e8bde4b72a1d03e9d9e7c203ce86))
* **investigate:** require reproducing the exact bug mechanism, not just red ([b79e80b](https://github.com/yearofthedan/weaver/commit/b79e80bdfc73e4c77f27889140ee53d6f24f7d2e))

## [0.1.8](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.7...weaver-v0.1.8) (2026-07-23)


### Features

* **eval:** accept npx weaver prefix in matchWeaverCommand ([a5b9e59](https://github.com/yearofthedan/weaver/commit/a5b9e59a15a33efb4501a2030597844cb996a20d))
* **eval:** add a mutation-testing lane scoped to the eval harness ([6c52de0](https://github.com/yearofthedan/weaver/commit/6c52de0755d9f1c21a8377206dc5b5ca736a3149))
* **eval:** add agentic loop for eventual-operation trigger metric ([6d68af8](https://github.com/yearofthedan/weaver/commit/6d68af8d9275d019bc620a9bd9f6c7de5ea389d9))
* **eval:** add agentic trigger lane ([4649ef5](https://github.com/yearofthedan/weaver/commit/4649ef5da626aca5bd8c11e556df66fd7ba41b1a))
* **eval:** add available_skills framing and rate-lane tool set ([a2ea8f7](https://github.com/yearofthedan/weaver/commit/a2ea8f7e6d5bb6ce8983fcb0bea2dae68931e6bd))
* **eval:** add boundary over-trigger guard and matchedAtStep reporting to agentic lane ([fe649db](https://github.com/yearofthedan/weaver/commit/fe649db2a605ce7aa98f3e86f0682ed29f9029a7))
* **eval:** add canned tool-result source for the agentic loop ([3f47ec2](https://github.com/yearofthedan/weaver/commit/3f47ec2e62b4ac8e899fc339eefd7ed5d36f3a21))
* **eval:** add expected weaver subcommand to skill-trigger cases ([5b1a430](https://github.com/yearofthedan/weaver/commit/5b1a4303f282b3caf295ab0369a18364875f14cc))
* **eval:** add isWeaverInvocation, computeRate, and export readSkillFile ([e9df4db](https://github.com/yearofthedan/weaver/commit/e9df4db8c9228c13b6c615570d8309ced4487391))
* **eval:** add optional hard-fail veto to runAgenticLoop ([84d892d](https://github.com/yearofthedan/weaver/commit/84d892df16d74633f2a220492013539bd4f888ee))
* **eval:** add per-case seed depth and observational gating to the agentic trigger lane ([cbe9ed1](https://github.com/yearofthedan/weaver/commit/cbe9ed162c82c389f078555fe548609024e0acf1))
* **eval:** add per-lane temperature config and hosted-endpoint fail-fast ([9d3b94e](https://github.com/yearofthedan/weaver/commit/9d3b94eeb0a1c90fd97c6da26ebe0914f1816713))
* **eval:** add WEAVER_EVAL_PROVIDER to pin the OpenRouter backend ([5e69744](https://github.com/yearofthedan/weaver/commit/5e697449403de44c475d8f818df50acaac2ebeb9))
* **eval:** add weaverSubcommand to parse the CLI subcommand token ([f0e8cc8](https://github.com/yearofthedan/weaver/commit/f0e8cc8ddbda2b7647537a2e472714a28c77c1dc))
* **eval:** capture the model's text when an agentic trial abandons ([d9dfb9b](https://github.com/yearofthedan/weaver/commit/d9dfb9b0b32dea12d841086e36bf7e81633ab790))
* **eval:** classify command matches into correct/wrong-tool/wrong-args ([c83c1d0](https://github.com/yearofthedan/weaver/commit/c83c1d0fbf6c14462c91e8232f2d6f4b6f706afc))
* **eval:** classify weaver subcommands as mutating or read-only ([66b33fb](https://github.com/yearofthedan/weaver/commit/66b33fb482baa6f91cdcac74b9ca088f848d5155))
* **eval:** credit right-skill tool call as a stopgap trigger proxy ([1283cc5](https://github.com/yearofthedan/weaver/commit/1283cc5fafede7e356802b53e462aa6468f9c121))
* **eval:** generalize agentic loop to predicate-based matching with SKILL.md tracking ([5a58952](https://github.com/yearofthedan/weaver/commit/5a58952683717f72bb9f31440907019d7c1d4270))
* **eval:** hard-fail the skill-trigger lane on a mutating competitor ([8125ea2](https://github.com/yearofthedan/weaver/commit/8125ea26df858d89c90c4624157d7b0797604ff8))
* **eval:** let a case override the canned result per weaver subcommand ([eb9415a](https://github.com/yearofthedan/weaver/commit/eb9415a85dfe235ed72eec0ff7c7b99668919aab))
* **eval:** let a case own its canned tool results ([ce1a1de](https://github.com/yearofthedan/weaver/commit/ce1a1dec3accccefe20ac6171039e18210accc4d))
* **eval:** log raw tool arguments and SKILL.md reads in rate-lane trails ([a3d223b](https://github.com/yearofthedan/weaver/commit/a3d223b90c82893d2ab62619d36cdf5a20e74157))
* **eval:** retire the single-shot trigger lanes and skillTools() ([c85e6e5](https://github.com/yearofthedan/weaver/commit/c85e6e5ec353516a46c63c86d2f057ce9a23274f))
* **eval:** rewire agentic trigger lane to two-hop rate design ([49bc204](https://github.com/yearofthedan/weaver/commit/49bc204c8f9aa0012bd61604a35e23298b588db1))
* **eval:** simulate the host skill mechanism in the rate lane ([d0d8c11](https://github.com/yearofthedan/weaver/commit/d0d8c11a1b3d9c4940c755ab6ed613b1b04a905e))
* **ports:** add readdir to the FileSystem port ([63087a7](https://github.com/yearofthedan/weaver/commit/63087a75c150d794a30bc55ee338730d623770ff))
* **skills:** add /investigate skill and [needs investigation] tag ([de744df](https://github.com/yearofthedan/weaver/commit/de744dfb21f53c83ba47dea228897e1d112ef2bc))
* **skills:** lead trigger descriptions with task phrasings, add tsc contrast ([8455693](https://github.com/yearofthedan/weaver/commit/845569363fdb0e5510ac1f80ebee52858c99475e))


### Bug Fixes

* **daemon:** register signal handlers before the daemon becomes discoverable ([eb44349](https://github.com/yearofthedan/weaver/commit/eb44349be5f0d7c468b5f4ca8932895a4fc21d52))
* **deps:** update dependency @vue/language-core to v3.3.6 ([4945d20](https://github.com/yearofthedan/weaver/commit/4945d20f6ad5a8138fff57baae086b6a95ded241))
* **deps:** update dependency @vue/language-core to v3.3.7 ([a9d6342](https://github.com/yearofthedan/weaver/commit/a9d63427ce28c28a5dc6693a84b5488f626088e1))
* **deps:** update vue-language-tools monorepo to v3.3.5 ([e4fda04](https://github.com/yearofthedan/weaver/commit/e4fda046a6a9202f50f5d6024f6329fd4c85402e))
* **eval:** detect a skill-load bundled as a non-first call ([8e02e00](https://github.com/yearofthedan/weaver/commit/8e02e00f0035ffce861527ac12f40672291be973))
* **eval:** drop unsatisfiable changelog pre-step from pressured replace-text rung ([ffd0745](https://github.com/yearofthedan/weaver/commit/ffd0745dbd80c61965cc0f92386db6b7ef7da567))
* **eval:** grade a hallucinated tool as a miss, not a harness crash ([50d6285](https://github.com/yearofthedan/weaver/commit/50d62857231397acdc2749e6b7a64b792ea0f00b))
* **eval:** guard WEAVER_EVAL_TEMPERATURE against blank and non-numeric values ([3bb8550](https://github.com/yearofthedan/weaver/commit/3bb8550da60a8feeed469266added406eeec2f86))
* **eval:** match path key args by trailing segment, not exact string ([deeda72](https://github.com/yearofthedan/weaver/commit/deeda723edaaa1a419fd93608b42f42be4cbb78a))
* **eval:** match skill SKILL.md reads by path suffix, not exact equality ([d51608c](https://github.com/yearofthedan/weaver/commit/d51608caafc8ba0ea2bc2fce3879c50f6a403191))
* **eval:** name the file in the pressured rename task ([9730c60](https://github.com/yearofthedan/weaver/commit/9730c60bf7b5679831c45901a621400712123a89))
* **eval:** replay agentic turns as a standard tool exchange ([d43ca3b](https://github.com/yearofthedan/weaver/commit/d43ca3b71c4f52b2a6e88f630a9af7bbccc0d592))
* **eval:** reshape pressured search-text rung so weaver's edge is real ([23f8eb0](https://github.com/yearofthedan/weaver/commit/23f8eb0d508b9f439a720482f0098a5fe5882e70))
* **eval:** split &&-chained bash commands in trigger matching ([533d09a](https://github.com/yearofthedan/weaver/commit/533d09a43bbf4d8a237585c3f8a85792c0a86d09))
* **eval:** split &&-chains when detecting a mutating competitor ([8e09165](https://github.com/yearofthedan/weaver/commit/8e091657c986a3d83acc8edc5061733edda664a0))
* **eval:** split pressured replace-text rung into active/passive ([2b7c808](https://github.com/yearofthedan/weaver/commit/2b7c808e7bcb1216f759183d63486aa4c71e9e74))
* **eval:** stop feeding unrelated scenario fixtures on unanticipated hops ([a2d1faf](https://github.com/yearofthedan/weaver/commit/a2d1faf5aaf4cba0d499bd9c4d9e3629232b905e))
* **eval:** surface empty-completion providers instead of scoring them 0 ([57d5510](https://github.com/yearofthedan/weaver/commit/57d5510e837808c3e0e84092b405c8875dbcf108))
* **eval:** tolerate malformed tool-call JSON from hosted models ([e8fd623](https://github.com/yearofthedan/weaver/commit/e8fd623b4bb372a2195a663aaba976a973f8de2b))
* **skills:** restore move-file/delete-file command-stage emission ([df6f951](https://github.com/yearofthedan/weaver/commit/df6f95126ac86a6bc77089360ef5de379fa32a97))
* **skills:** weaver-refactor owns the locate→rename flow ([3422c66](https://github.com/yearofthedan/weaver/commit/3422c667f0c0a2ec6e3edfb498f0c57bd7e967e8))


### Reverts

* command-lane free-hand runAgenticLoop rewrite ([28d3f0e](https://github.com/yearofthedan/weaver/commit/28d3f0e6da04bb3cbcf451da79f7a265d0f933f1))

## [0.1.7](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.6...weaver-v0.1.7) (2026-06-16)


### Features

* **eval:** add adversarial trigger lane ([24e2bb3](https://github.com/yearofthedan/weaver/commit/24e2bb3a0adfbaed96f1e439a9a36b83a768ef85))
* **eval:** add cluttered system prompt builder for the adversarial lane ([21adb51](https://github.com/yearofthedan/weaver/commit/21adb51440ec6fd652675cda41d31e923c2dd93a))
* **eval:** add grep-primed habit-momentum seed for the adversarial lane ([8b1e8b4](https://github.com/yearofthedan/weaver/commit/8b1e8b45bb2537314f5388fd3cb431118e1bca8e))
* **eval:** export COMPETING_TOOLS for the adversarial trigger lane ([5e877d5](https://github.com/yearofthedan/weaver/commit/5e877d56a89ac6107050990401f47656dea803fc))
* **eval:** forward WEAVER_EVAL_API_KEY as bearer auth to model server ([5d8e144](https://github.com/yearofthedan/weaver/commit/5d8e144e97ce1271a5ff4d06880d92edfa642607))
* **file-walk:** wire compileGlob into walkWorkspaceFiles; smoke-test both operations ([d75d167](https://github.com/yearofthedan/weaver/commit/d75d167cde5e0faffbfe0099af8a3f460c406862))
* **globs:** add compileGlob with single brace group expansion ([862b53d](https://github.com/yearofthedan/weaver/commit/862b53d28c94ced342c6486acff7b10be57ed2bb))


### Bug Fixes

* ignore reports/ contents so stryker cache stays addable ([73f08b6](https://github.com/yearofthedan/weaver/commit/73f08b6ff57d179164dc897ce9e07d258a6cc335))
* **test:** scrub leaked git env so the suite is hermetic ([0baea08](https://github.com/yearofthedan/weaver/commit/0baea085534b6927ec622715c6a1cc74167335cd))

## [0.1.6](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.5...weaver-v0.1.6) (2026-06-12)


### Features

* **cli:** add `weaver skills install` command ([2d5be91](https://github.com/yearofthedan/weaver/commit/2d5be91401ac5e81b769c63af9a5523b4ef37577))
* **cli:** remove serve command and MCP transport ([500f95a](https://github.com/yearofthedan/weaver/commit/500f95abd7e6ab2eaa84e00f5e53cf88fd32b4cc))
* **cli:** render JSON parameter breakdown in subcommand --help output ([b652295](https://github.com/yearofthedan/weaver/commit/b6522959dd0f2c38074ddaa09f8362f377419d0a))
* **eval:** adapt harness to local-model realities — per-skill tools, text emission, qwen2.5 ([32ae35a](https://github.com/yearofthedan/weaver/commit/32ae35a64e76c604af95f54dc83d022dbbfe42f5))
* **eval:** add case table, harness helpers, and coverage invariant ([b2f3455](https://github.com/yearofthedan/weaver/commit/b2f34559487c5bda81e818e38d3ceb7db8667144))
* **eval:** replace promptfoo harness with vitest + local model calls ([e189712](https://github.com/yearofthedan/weaver/commit/e18971202024be9d3a18fff2020b0df25c996da7))
* **schema:** co-locate parameter descriptions on Zod schema fields ([b5e4e7e](https://github.com/yearofthedan/weaver/commit/b5e4e7efe9991ffb864957f5f770b53887ae2f52))


### Bug Fixes

* **deps:** regenerate pnpm-lock.yaml in 9.0 format with pnpm 10 ([d8b101e](https://github.com/yearofthedan/weaver/commit/d8b101ebd6b95442ae06858b78812a6382f9cc31))
* **deps:** update vue-language-tools monorepo to v3.3.4 ([e80afda](https://github.com/yearofthedan/weaver/commit/e80afda9548548ea2c9c3a1f01107aa2448fd7a3))
* **skills:** correct stale cross-reference and over-replaced case id ([63fe9d0](https://github.com/yearofthedan/weaver/commit/63fe9d0207f9cd9170ab4773f7c505861e3a2daf))

## [0.1.5](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.4...weaver-v0.1.5) (2026-06-05)


### Bug Fixes

* **deps:** update vue-language-tools monorepo to v3.3.3 ([ee006c0](https://github.com/yearofthedan/weaver/commit/ee006c0a2d5d85e5cb83f864b7615b1342c1e96d))

## [0.1.4](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.3...weaver-v0.1.4) (2026-06-01)


### Bug Fixes

* **cli:** exit cleanly after spawning daemon ([72d5daa](https://github.com/yearofthedan/weaver/commit/72d5daa36573ef4bce506af47b4da0e3a284c8e9))
* **deps:** update dependency @vue/language-core to v3.3.2 ([baad07b](https://github.com/yearofthedan/weaver/commit/baad07b45bb611110e291c6b5ded06727dfc1efa))
* **deps:** update dependency commander to v15 ([b6afc74](https://github.com/yearofthedan/weaver/commit/b6afc74a97c216115eb0a2936fcab49f33042556))

## [0.1.3](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.2...weaver-v0.1.3) (2026-05-13)


### Features

* **fixtures:** add seedNamedFixture and seedInlineFixture body helpers ([856c9eb](https://github.com/yearofthedan/weaver/commit/856c9eb962d70e6a6feee4420d55e895ae0e3ffe))
* **vue:** add self-import when symbol still used in script after move ([912dcc3](https://github.com/yearofthedan/weaver/commit/912dcc329d6857338948cbe23fb0d0f725031d28))
* **vue:** rewrite .ts and .vue importers after vue moveSymbol ([481aeb1](https://github.com/yearofthedan/weaver/commit/481aeb1c84c49ba77e04c323d9a08aadbac38f72))
* **vue:** support .vue destination in moveSymbol from .vue source ([fdb2107](https://github.com/yearofthedan/weaver/commit/fdb210794bb9efdf24315b038556f2128991e423))
* **vue:** support moveSymbol from .vue script setup to .ts dest ([df4d7c1](https://github.com/yearofthedan/weaver/commit/df4d7c178694bf0b65e9c6ec75f23452d07172a7))


### Bug Fixes

* make filesModified exhaustive and promote response-trust to invariant ([cf4dcca](https://github.com/yearofthedan/weaver/commit/cf4dcca01a95ec29eceab13d4f6474bfb05c2ea9))
* **package:** unblock consumer install and drop alpha dist-tag ([1ce0328](https://github.com/yearofthedan/weaver/commit/1ce0328270af643ed2ae3a9ba4cd49910632932e))

## [0.1.2](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.1...weaver-v0.1.2) (2026-05-11)


### Features

* **check:** run coverage as part of pnpm check ([0254f1a](https://github.com/yearofthedan/weaver/commit/0254f1a15dd4d8cf0b9036e2388548c7ea00b9eb))
* **cli:** prioritise CLI as primary interface, fix --help exit code ([6d23e27](https://github.com/yearofthedan/weaver/commit/6d23e27054a119f41b408543f1245c225a58eec6))
* **scripts:** add devcontainer up and connect scripts ([493b550](https://github.com/yearofthedan/weaver/commit/493b5508bdbcef5c25d456a865c2ed8de04586b5))
* **ts-engine:** add import integrity to moveSymbol ([5c6ab54](https://github.com/yearofthedan/weaver/commit/5c6ab54050347a391190245d2d1b041577191b40))
* **ts-engine:** add nameMatches to rename — scan modified files for derived identifier names ([74ee159](https://github.com/yearofthedan/weaver/commit/74ee15956d0a452c9c2e058c2068cbdca18df573))
* **vue-engine:** add .vue SFC support to getTypeErrors ([cf629bd](https://github.com/yearofthedan/weaver/commit/cf629bd35821eafd10257bf80123957b643f24af))
* **vue-engine:** add nameMatches to VolarEngine.rename ([8d9620e](https://github.com/yearofthedan/weaver/commit/8d9620e0678b81ca3ff904c6b905b54b61cb50c1))
* **vue-engine:** extract function from &lt;script setup&gt; blocks ([73beb96](https://github.com/yearofthedan/weaver/commit/73beb96f44179829d2f87d39d002c6fd4cef1f68))
* **vue-engine:** rewrite Vue import specifiers after directory move ([53d8c61](https://github.com/yearofthedan/weaver/commit/53d8c6145ef6ae324400c3a560694de81c1a704e))


### Bug Fixes

* **ci:** add id-token: write permission to quality-feedback job ([7ebd38f](https://github.com/yearofthedan/weaver/commit/7ebd38f0509024fcb73fb7430b73aa61d18103cf))
* **ci:** scope mutation testing to fast-test tier and cache results ([e363dd2](https://github.com/yearofthedan/weaver/commit/e363dd24351804be1bb7b19896a5195fae025e9b))
* **deps:** override fast-uri to 3.1.2 to patch path traversal and host confusion vulns ([3c827b5](https://github.com/yearofthedan/weaver/commit/3c827b597c7ff7359b6383299d4e961d381ec0af))
* **deps:** regenerate pnpm-lock.yaml with overrides metadata ([4d679d6](https://github.com/yearofthedan/weaver/commit/4d679d6c63f41ccec04500c3e491acb9373b7b65))
* **deps:** regenerate pnpm-lock.yaml with overrides metadata for promptfoo 0.121.11 ([cfd11fc](https://github.com/yearofthedan/weaver/commit/cfd11fca1c1809ac75f3233df27be8556a5b9665))
* **deps:** update dependency @vue/language-core to v3.2.7 ([bd6eb9a](https://github.com/yearofthedan/weaver/commit/bd6eb9a0c6f08bf2614dfe8cc58e938fad0219af))
* **deps:** update dependency @vue/language-core to v3.2.8 ([a770dd0](https://github.com/yearofthedan/weaver/commit/a770dd0fdf6c9f440210239fd2c164c10d371fc2))
* **deps:** update dependency safe-regex2 to v5.1.1 ([be98d9e](https://github.com/yearofthedan/weaver/commit/be98d9ee857a64b3eaa7dd210ea7eee91169acac))
* **deps:** update dependency zod to v4.4.1 ([a1771f9](https://github.com/yearofthedan/weaver/commit/a1771f992c3e9be001e8202c8c51b15e6675919e))
* **deps:** update dependency zod to v4.4.3 ([82b80e4](https://github.com/yearofthedan/weaver/commit/82b80e40bb155952c4745a744840cf7d32e7db73))
* **lint:** sort imports in vue engine after applyRenameEdits addition ([5c2c14c](https://github.com/yearofthedan/weaver/commit/5c2c14c89bf096e86e9956e6beb4479420ad66df))
* **renovate:** correct devcontainer manager name ([99ffbe9](https://github.com/yearofthedan/weaver/commit/99ffbe9e6ee9f4c8c8281a11d5c7a1526fcb6229))
* **security,daemon:** canonicalise restricted paths and workspace keys via realpathSync ([88be01a](https://github.com/yearofthedan/weaver/commit/88be01a69b1b272fae4d23ffc962a812b33aeeda))
* **test:** remove non-null assertions in extract-symbol.test.ts ([f71a8d2](https://github.com/yearofthedan/weaver/commit/f71a8d2393dc558d9e2d3464447ee711a3bc978e))
* **ts-engine:** remove incorrect realpathSync from getEditsForFileRename ([9d7d43e](https://github.com/yearofthedan/weaver/commit/9d7d43e90b9c1d882d49e12521816969920a822d))
* **vue-engine:** use virtual .vue.ts paths for moveDirectory import rewriting ([78f0d9f](https://github.com/yearofthedan/weaver/commit/78f0d9f0a80d8078d11c1f051f39cdb23f2de6fe))
* **vue:** convert dynamic import to static; add applyExtractSymbol unit tests ([5eadd5f](https://github.com/yearofthedan/weaver/commit/5eadd5f916424cb92a82d6bc029088bde872c4fc))
* **vue:** throw INTERNAL_ERROR when extracted function not found ([7eafb18](https://github.com/yearofthedan/weaver/commit/7eafb18f28f75d0322e12e0f7ce6dcf086ab53e5))


### Reverts

* remove noise handoff entry for env-only test failures ([d9dc19a](https://github.com/yearofthedan/weaver/commit/d9dc19ad7a8f03aa20daacf70ff06d4408559800))

## [0.1.1](https://github.com/yearofthedan/weaver/compare/weaver-v0.1.0...weaver-v0.1.1) (2026-04-04)


### Features

* **agents:** add agent notes scratchpad for execution agent ([8c3fef1](https://github.com/yearofthedan/weaver/commit/8c3fef150e444cb9e22a6e548ae87fe7df9bebab))
* **agents:** add implementation-context skill and rework execution agent ([553f15e](https://github.com/yearofthedan/weaver/commit/553f15e2cdf989978edc045f6b5ee68b33cf781e))
* **agents:** add spec-agent and execution-agent subagent definitions ([4c016b4](https://github.com/yearofthedan/weaver/commit/4c016b4e0da089b2646b3e9f474c7e0a75434377))
* **ci:** add mutation triage skill and CI gate ([d10999b](https://github.com/yearofthedan/weaver/commit/d10999b37d4f716a0bb0ac22df2f2fbf62e8f47a))
* **cli:** add operation subcommands with JSON params ([f59e96e](https://github.com/yearofthedan/weaver/commit/f59e96ed37346fa510687404166decfdff52e8d5))
* **cli:** make --workspace optional, default to process.cwd() ([5daa2bc](https://github.com/yearofthedan/weaver/commit/5daa2bc4551894ce589166d436f4bc04592fc5bd))
* **compilers:** add moveDirectory to Compiler interface with ts-morph batch implementation ([ac04f03](https://github.com/yearofthedan/weaver/commit/ac04f034f2f878dca0b6f462211c38bf12bb1969))
* **daemon:** add opt-in verbose logging and surface skipped files ([c84d8bb](https://github.com/yearofthedan/weaver/commit/c84d8bb4946bab30c59d64a8d0f0dc479a959456))
* **daemon:** introduce LanguagePlugin contract and registry ([476fdda](https://github.com/yearofthedan/weaver/commit/476fddab623d31f3211aa37d4b846e60be251f63))
* **daemon:** protocol version check in ensureDaemon ([987b16b](https://github.com/yearofthedan/weaver/commit/987b16b5dea351dba8a1b570ebe074922bdb75db))
* **daemon:** replace ok field with three-value status in wire protocol ([a04cd08](https://github.com/yearofthedan/weaver/commit/a04cd08bcd6dc1d7fd8c145c86c76e253ea71bf0))
* **daemon:** return status warn when write operations leave type errors ([13dc34d](https://github.com/yearofthedan/weaver/commit/13dc34d41170a332e5794df23a635db2e441461d))
* **dispatcher:** make checkTypeErrors default-on for AI agent users ([f88c428](https://github.com/yearofthedan/weaver/commit/f88c428cc4e90ff453b8aede0c7fc043a3832c7e))
* **domain:** add ImportRewriter service with unit tests ([dbadc7e](https://github.com/yearofthedan/weaver/commit/dbadc7e6d69167d8061f289cfe44d231857b9c27))
* **domain:** add rewriteMovedFileOwnImports utility for moveFile ([55031ce](https://github.com/yearofthedan/weaver/commit/55031cecd55b647b04273d85066cad92448c0ab5))
* **domain:** add SymbolRef.fromExport with exported-symbol resolution ([9696aba](https://github.com/yearofthedan/weaver/commit/9696abaa7111764313f4a678b688671c8cef9ded))
* **domain:** add WorkspaceScope for boundary tracking and modification recording ([2327dd9](https://github.com/yearofthedan/weaver/commit/2327dd9ac6743d8f8a4b77b0c717282341490321))
* **domain:** extract fallback walk as shared rewriteImportersOfMovedFile function ([0ae3f29](https://github.com/yearofthedan/weaver/commit/0ae3f290798deb411627fb9ac2cd9462b72675d9))
* **domain:** isDirectExport distinguishes direct exports from re-exports ([30637c3](https://github.com/yearofthedan/weaver/commit/30637c348331c20f7c977fac1dc022f8ad1a2b2a))
* **domain:** make SymbolRef.remove() idempotent ([0aa34ce](https://github.com/yearofthedan/weaver/commit/0aa34ceac2405db24aecf68bfa67427c976a487e))
* **domain:** unwrap VariableDeclaration to VariableStatement in SymbolRef ([df863f4](https://github.com/yearofthedan/weaver/commit/df863f44d1d315416cec93ace939148136fd88fc))
* **eval:** add PromptFoo-based tool-description smoke test ([28cd5ea](https://github.com/yearofthedan/weaver/commit/28cd5eafea77d36602cb9e532ebc564662354cbe))
* **eval:** realistic prompts, two-step flows, and competing-tool tests ([14bbf17](https://github.com/yearofthedan/weaver/commit/14bbf170f351db4c389d4eaa3de8375d1af59be2))
* **mcp:** expose force parameter on moveSymbol tool ([c232094](https://github.com/yearofthedan/weaver/commit/c23209404f2b55ad2e0e058be8b922f4dfcf2ea3))
* **mcp:** standardise tool descriptions and move DAEMON_STARTING to server instructions ([33bc10f](https://github.com/yearofthedan/weaver/commit/33bc10ff77ad612bbb3ca2e5b727b47459b43e55))
* **mutation:** enable perTest coverage and fix test exclusions ([dbc4b38](https://github.com/yearofthedan/weaver/commit/dbc4b38a332285fd99d9f0022c9850e84611f979))
* **operations:** add checkTypeErrors param to write operations ([9e0117f](https://github.com/yearofthedan/weaver/commit/9e0117f527f3c165b1f45a8718a62dd3d81d8a88))
* **operations:** add deleteFile operation ([33c517c](https://github.com/yearofthedan/weaver/commit/33c517c870637d6727f65d5f602371d99feec262))
* **operations:** add findImporters — who imports this file? ([a6821bd](https://github.com/yearofthedan/weaver/commit/a6821bd48e35ca01d04abb1c98acff81c85de9f3))
* **operations:** add getTypeErrors MCP tool ([bc4cfc8](https://github.com/yearofthedan/weaver/commit/bc4cfc804190f86665436756069e0a38ce6033e3))
* **operations:** add moveDirectory operation (AC1) ([0acb303](https://github.com/yearofthedan/weaver/commit/0acb303e8a0f98fc9aef3615b1f8d0a4a2452772))
* **operations:** force flag replaces dest declaration with source version ([504a1d1](https://github.com/yearofthedan/weaver/commit/504a1d140c6a4be0d5319dc834294ab10fba6d67))
* **operations:** return SYMBOL_EXISTS when dest already exports the symbol ([b63248a](https://github.com/yearofthedan/weaver/commit/b63248ac9e883a2d8feaae592b2f3ad9e9c11070))
* **operations:** update deleteFile to use Engine.deleteFile() ([df9ec3b](https://github.com/yearofthedan/weaver/commit/df9ec3b2cfff827d84f01a366b47f804e2e1758e))
* **pkg:** add exports map and engines field for public release ([f6986dc](https://github.com/yearofthedan/weaver/commit/f6986dc82a36f72a3042a924a6f2d3dfbc67e81d))
* **ports:** add FileSystem port with NodeFileSystem and InMemoryFileSystem ([a10b5cb](https://github.com/yearofthedan/weaver/commit/a10b5cb93453357308025cfe68f32e03244b845e))
* prepare npm distribution as @yearofthedan/light-bridge ([def6d7d](https://github.com/yearofthedan/weaver/commit/def6d7dfcf1ec8c847090de89c28a24b07ed2d10))
* rename project from light-bridge to weaver ([8860831](https://github.com/yearofthedan/weaver/commit/8860831ff062fa2a612b4d60166989518abb4e45))
* **searchText:** replace context array with surroundingText string ([5b22e85](https://github.com/yearofthedan/weaver/commit/5b22e85a74aa93daac849ec7b5567ee52eddc21b))
* **security:** reject control characters in file paths ([585ae5a](https://github.com/yearofthedan/weaver/commit/585ae5a680cde59c0d23fc4e24bf3db0dd7e8419))
* ship refactoring skill file with npm package ([c8306da](https://github.com/yearofthedan/weaver/commit/c8306da13823cc97b2ce23f3170f3a4aa1c87b54))
* **skills:** add CLI refactoring skill for agents without MCP ([2c79cd2](https://github.com/yearofthedan/weaver/commit/2c79cd2d94a1c3af00889a2b733c40025bd7866b))
* **stryker:** enable incremental mode with committed cache ([44e1324](https://github.com/yearofthedan/weaver/commit/44e1324ca7f22610485a3a0eb1ba01934a98733f))
* **test:** add Stryker mutation testing for security and utils ([3444c98](https://github.com/yearofthedan/weaver/commit/3444c98dfdc465961ef94478906641e07e1266a2))
* **ts-engine:** add extractFunction MCP tool ([d8112f1](https://github.com/yearofthedan/weaver/commit/d8112f1fc6cc96720e162937d084dfff832cb332))
* **ts-engine:** create tsMoveFile standalone action function ([3d0d6d5](https://github.com/yearofthedan/weaver/commit/3d0d6d51be7af9b2eebfcb8b02fb807ab29aa050))
* **ts-engine:** expand project graph to include all workspace files ([a12edd5](https://github.com/yearofthedan/weaver/commit/a12edd5b7b341fa15587f8be3797657ce5885827))
* **ts-engine:** extract tsDeleteFile standalone action function ([0e554f8](https://github.com/yearofthedan/weaver/commit/0e554f8f65c02b88fdaac5f3bae6740feefa4168))
* **vue-engine:** expand Volar project graph to include all workspace files ([d925161](https://github.com/yearofthedan/weaver/commit/d925161b9cb2174837e2c97a80158e63411b14ed))
* **vue-engine:** implement getFileReferences for Vue projects ([3e10774](https://github.com/yearofthedan/weaver/commit/3e1077445c9b9ce9a5f7e96e8146b1e878207957))


### Bug Fixes

* **agents:** prevent execution agent from completing orchestrator tasks ([e267bec](https://github.com/yearofthedan/weaver/commit/e267bec5f45e5d417f4da0fe526b22d95041f6c7))
* **agents:** remove dead Agent(Explore) config, add tee rule to system prompt ([34daf19](https://github.com/yearofthedan/weaver/commit/34daf1922eb98449596863482fcc63d0b98998b5))
* **agents:** remove spec-agent subagent ([89511b6](https://github.com/yearofthedan/weaver/commit/89511b6d77a50f1b1217bf4621e0ff3ddaac7886))
* apply biome formatting to package.json ([22179bd](https://github.com/yearofthedan/weaver/commit/22179bd1b86db9251d5d58e3d171f86e12803de5))
* **biome:** update schema version to match CLI 2.4.6 ([45ebfa5](https://github.com/yearofthedan/weaver/commit/45ebfa55a7e003bbd4b5c2df7bdf69da49a52fda))
* **ci:** add contents: read permission to CodeQL workflow ([b310063](https://github.com/yearofthedan/weaver/commit/b3100633c958decc4b5ef49f5dabb4a866d7cc7a))
* **cli:** set execute permission on dist/cli.js after build ([#45](https://github.com/yearofthedan/weaver/issues/45)) ([f2268bc](https://github.com/yearofthedan/weaver/commit/f2268bc94caa5cf7e437248f837e826ae5e71f0f))
* **compilers:** rewrite imports inside moved out-of-project files ([730b7c6](https://github.com/yearofthedan/weaver/commit/730b7c6badd88c0ca0b3bd132695b5b1b9685441))
* **compilers:** use sourceFile.getFilePath() for TS language service calls ([d90bd39](https://github.com/yearofthedan/weaver/commit/d90bd39a105e5ced0f309823e095352c4d72e0c9))
* **daemon:** preserve PARSE_ERROR for JSON syntax errors in catch-all ([08ca1a4](https://github.com/yearofthedan/weaver/commit/08ca1a4262612748882a1a896a777509159fbadb))
* **daemon:** use INTERNAL_ERROR for unexpected errors in catch-all ([2d98ed8](https://github.com/yearofthedan/weaver/commit/2d98ed8bc46f049621d6272167fbb83e4a62ad47))
* **daemon:** use JSON lockfile and socket check to detect recycled PIDs ([0293a6e](https://github.com/yearofthedan/weaver/commit/0293a6e9feb35f5562b81c18a97fef42643fa212))
* **deps:** downgrade typescript to 5.9.3 for ts-morph compatibility ([cdc27f8](https://github.com/yearofthedan/weaver/commit/cdc27f80c22b96415f7364c4759604e52c316282))
* **deps:** pin vulnerable transitive deps via pnpm overrides ([d43e4a9](https://github.com/yearofthedan/weaver/commit/d43e4a958f36edb6544ac0b79a6ecdbadf7afedb))
* **deps:** update dependency @modelcontextprotocol/sdk to v1.27.1 ([dc85f84](https://github.com/yearofthedan/weaver/commit/dc85f847be649217e924c85c6499b5cd280240f5))
* **deps:** update dependency @modelcontextprotocol/sdk to v1.28.0 ([8029853](https://github.com/yearofthedan/weaver/commit/8029853ab27e3a4e50a2be5906302d419e946095))
* **deps:** update dependency @modelcontextprotocol/sdk to v1.29.0 ([8061c2e](https://github.com/yearofthedan/weaver/commit/8061c2e0a00493890d0e56547a1ff21ef3e980b2))
* **deps:** update dependency @vue/language-core to v3.2.5 ([b3a10bf](https://github.com/yearofthedan/weaver/commit/b3a10bf3fe671d51efac83befd23b09a9fc83ebf))
* **deps:** update dependency @vue/language-core to v3.2.6 ([a782513](https://github.com/yearofthedan/weaver/commit/a78251395819be57be514dfcd68ad868dbb73bbe))
* **deps:** update dependency commander to v14 ([ce879e6](https://github.com/yearofthedan/weaver/commit/ce879e6c0d7d8b1f473480fe398997899ee1eaf4))
* **deps:** update dependency safe-regex2 to v5.1.0 ([c17647c](https://github.com/yearofthedan/weaver/commit/c17647cd6dcb45945a986763f4d05f468de4eb1d))
* **deps:** update dependency ts-morph to v27 ([e478af1](https://github.com/yearofthedan/weaver/commit/e478af157b36b968fa85307e036fb6a48d743371))
* **deps:** update dependency typescript to v6 ([3dda7c9](https://github.com/yearofthedan/weaver/commit/3dda7c9a6472fbb4c54875407c03edd4c90e00d5))
* **docs:** remove success message from response examples ([5f42e7a](https://github.com/yearofthedan/weaver/commit/5f42e7aecc7869039df149f9d15c7c8a487191f6))
* **eval:** resolve 3 failures from first live run ([ea679e7](https://github.com/yearofthedan/weaver/commit/ea679e7dcf27ce67fb257ea73bcfc637d8a7031f))
* **file-walk:** filter git-tracked files deleted from disk ([b96ff76](https://github.com/yearofthedan/weaver/commit/b96ff76af845b02578bad6320e83bb318f3b7330))
* **lint:** resolve noNonNullAssertion warnings and bump biome schema ([f63c205](https://github.com/yearofthedan/weaver/commit/f63c20577c41c9275dfa5d6b10e3f3309e963ba6))
* **mcp:** add 30s timeout to callDaemon socket ([9ddeafa](https://github.com/yearofthedan/weaver/commit/9ddeafa87aa8859f10ece63bd120505b3c6ae971))
* **mcp:** distinguish connection failures from other errors in catch block ([61fd335](https://github.com/yearofthedan/weaver/commit/61fd335803bdfa7998084dfbf45c6fc9f71b3798))
* **mcp:** fix stderr buffer re-parsing and derive input schemas from schema.ts ([058c2d0](https://github.com/yearofthedan/weaver/commit/058c2d04063127b165b0ed591806f7d592ac87d6))
* **operations:** make moveDirectory atomic with compute-before-mutate ([a6b4698](https://github.com/yearofthedan/weaver/commit/a6b46981005ad361d4ad6aaddf0b27790df64a62))
* **operations:** reliably rewrite imports after moveFile ([4cb655a](https://github.com/yearofthedan/weaver/commit/4cb655a12e58a2ced469d14a3490cbdc3ae75657))
* **operations:** rewrite moveDirectory as thin orchestrator over compiler.moveDirectory() ([581b8b9](https://github.com/yearofthedan/weaver/commit/581b8b9bb75f62ddbb13a9d2e348c9dc843c8178))
* **operations:** strip DiagnosticMessageChain; use real chain fixture ([3b51b4f](https://github.com/yearofthedan/weaver/commit/3b51b4f88abd2bef5e1f46ca7b6de37330056e38))
* **renaming:** only rewrite import specifiers when renaming an import ([6e7f51b](https://github.com/yearofthedan/weaver/commit/6e7f51b8fd6d53259e971c7a0e6f692a9f587f92))
* restore section banners, only remove AC-referencing comments ([511952c](https://github.com/yearofthedan/weaver/commit/511952cd9c2b7ea6487439d855340a24dd821d46))
* **scripts:** split test script so file args work correctly ([31d074c](https://github.com/yearofthedan/weaver/commit/31d074c6613cb9ba525b4823302b76b107aaf2ff))
* **security:** delete dead protocol.ts (zero imports) ([49744f2](https://github.com/yearofthedan/weaver/commit/49744f283043b978d4d8c922f5ef883025804fbb))
* **security:** expand sensitive file blocklist ([580e2d2](https://github.com/yearofthedan/weaver/commit/580e2d25545b00ef4a9ae4a53f23d2f6caeff72f))
* **security:** guard deleteFile against sensitive files, add .envrc ([73da2ca](https://github.com/yearofthedan/weaver/commit/73da2caeb5484e03daa9249e2078c39b71af651b))
* **security:** resolve CodeQL code-scanning alerts ([6d64ecc](https://github.com/yearofthedan/weaver/commit/6d64ecc57ed77e874234e8ebd313832b29e54d00))
* **skills:** enforce checkpoint stops in spec workflow ([7b47671](https://github.com/yearofthedan/weaver/commit/7b47671c16a0d7b2118b539bb49bd3f66656a6f1))
* **skills:** steer spec red-flags toward quality model, not just size thresholds ([643b37b](https://github.com/yearofthedan/weaver/commit/643b37b8ae8e692de658491b57bfb6bb40e22a55))
* **stryker:** exclude __testHelpers__ from mutate glob ([3bcdcfe](https://github.com/yearofthedan/weaver/commit/3bcdcfe47422af6962d29e8e1a5c991cc0bb88a7))
* **stryker:** ignore .pnpm-store in sandbox copy ([13941c1](https://github.com/yearofthedan/weaver/commit/13941c1c344dcbae796bb563dbbcb8633655acf8))
* **test:** increase stop integration test timeout to 20s ([54ca5df](https://github.com/yearofthedan/weaver/commit/54ca5df2521d050845a502c409709548c1e6d119))
* **test:** pass workspace arg in moveFile Vue test; mark Issue [#3](https://github.com/yearofthedan/weaver/issues/3) done ([943f0ee](https://github.com/yearofthedan/weaver/commit/943f0ee9e35d9bb338a935d5c1d73526cfd4114c))
* **tests:** add global engine cleanup to prevent memory leaks ([517c2ba](https://github.com/yearofthedan/weaver/commit/517c2ba637a4b8f67bf07263dbcb7f82f27a9798))
* **tests:** parse JSON lockfile in killDaemon to stop daemon leaks ([1b8a59a](https://github.com/yearofthedan/weaver/commit/1b8a59a7de33fa507e21d75ac702a5a98445b1e7))
* **test:** use sandbox mode for Stryker, expand to full operations scope ([b1d4c4d](https://github.com/yearofthedan/weaver/commit/b1d4c4d2732629f149e5a44f744128ae7aa7c405))
* **ts-compiler:** preserve project graph across sequential moveFile calls ([5ecb3eb](https://github.com/yearofthedan/weaver/commit/5ecb3ebba89f14816bb15b12d817b13aa5bde3df))
* **ts-engine:** rewrite out-of-project imports after moveSymbol ([694c068](https://github.com/yearofthedan/weaver/commit/694c0689b2f4e81fbf217c47e672005fe53034be))
* update SECURITY.md advisory URL to renamed repo ([9f1da49](https://github.com/yearofthedan/weaver/commit/9f1da491ff863d2bb7f56576debee4647605cc14))
* **utils:** emit runtime .js extensions in computeRelativeImportPath ([04cb3aa](https://github.com/yearofthedan/weaver/commit/04cb3aa670608eee9ad8e04c369b9779f58ecd72))
* **utils:** make globToRegex match root-level files and directory direct children ([13899b4](https://github.com/yearofthedan/weaver/commit/13899b49932d3a07a9d6e665a8e9f5585028b3c2))
* **utils:** scope isVueProject to tsconfig include/exclude patterns ([095a694](https://github.com/yearofthedan/weaver/commit/095a694df4b9f1a922933247bc90d3d3de9254ff))
* **vue-provider:** call toVirtualLocation before findRenameLocations and getReferencesAtPosition ([7aca2a8](https://github.com/yearofthedan/weaver/commit/7aca2a81bea43c1cbabb76ab40a935dbad31cd9a))


### Performance Improvements

* **stryker:** exclude dispatcher tests from mutation runs ([2b369a0](https://github.com/yearofthedan/weaver/commit/2b369a0b3d78d1fbbc6905d82383534bef96dcd1))
