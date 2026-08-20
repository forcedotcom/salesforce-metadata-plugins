# [1.9.0](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/compare/v1.8.0...v1.9.0) (2026-08-20)


### Bug Fixes

* **flow:** align vibe-edit toggle labels with other plugins @W-23790451@ ([fce0f35](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/fce0f359d93d8ec5f20dbdf63fea8d7aad580a20))
* **permissionset:** keep vibe-edit toggle above marquee overlay so it resets ([fb558d8](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/fb558d8fd51132c04a5bf528b0c7d845e16d506b))
* **schema:** keep vibe-edit Select-to-Edit toggle above marquee overlay so it resets @W-23790451@ ([fcd61f5](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/fcd61f5e77b11e556192d2da126a743cf3104486))


### Features

* **permissionset:** make overview-card title + description selectable @W-23790451@ ([637c03a](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/637c03a432ad519c395b48e11a33f8b3f6b4479a))
* **permissionset:** onboard permission-set plugin to vibe-edit ([d93af69](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/d93af69251348681772faa3c88cb60dd002e9891))



# [1.8.0](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/compare/v1.7.0...v1.8.0) (2026-08-13)


### Bug Fixes

* **permissionset:** collapse nested rows and fix popover/sticky header overflow @W-23789621@ ([#105](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/issues/105)) ([70b4044](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/70b4044d63c68374c73175522a8820c3734d0b91))



# [1.7.0](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/compare/v1.6.0...v1.7.0) (2026-08-07)


### Bug Fixes

* **agent:** gate reasoning-card data-mv-id stamps on instructions @W-23522082@ ([cfcdd31](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/cfcdd311af1679f71736b0d77a9ca76750ecd730)), closes [#95](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/issues/95)
* **agent:** import useVibeEdit from core-sdk/vibe-edit subpath @W-23038638@ ([2f4000f](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/2f4000f2861ea0fb305127aaeaff186d9ce9fb28))
* **flexipage:** consume host-forwarded selectableNodes instead of recomputing locally ([9cada3d](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/9cada3db9827cad06931d940ab1ebeb382ac89ab))
* **flexipage:** restore vibe-edit toggle click + fix useVibeEdit subpath import @W-23038638@ ([fdc6f31](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/fdc6f310607a7e87fdeb5ef224ae0f4aa1be748a)), closes [#108](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/issues/108)
* **flow:** keep vibe-edit toggle clickable above marquee overlay ([9f1c242](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/9f1c242c37a837766c34a682f44a26d5adb7af47))
* **flow:** let vibe-edit hover highlight paint on flow nodes ([c66f966](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/c66f966a52cd4fe99c8d89aaed314039e6e31cbf))
* **flow:** make the Start element selectable for vibe-edit ([9692365](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/96923659fa84ef5e18952c2652f0994a047cbf34))
* **flow:** use crosshair cursor for selectable inspector rows to match canvas marquee @W-23420510@ ([e05a30d](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/e05a30d423636e62fc5a050600765e187918a160))
* **schema:** address PR [#93](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/issues/93) review comments ([41448ab](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/41448ab5b23368ec23dc13d0eccc0ef404861724))
* **schema:** import useVibeEdit from core-sdk/vibe-edit subpath @W-23038638@ ([a20945d](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/a20945d6417c4789a29cc74c585049e261392d62))


### Features

* **agent:** adopt SelectionGraph / vibe-edit — subagent nodes selectable @W-23038638@ ([36ad8d8](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/36ad8d8acda85c39af4d8d67fbe92c0673cf64f1))
* **agent:** granular vibe-edit selection — subagent, reasoning, actions & fields @W-23038638@ ([ee28983](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/ee289838c997a08245aa2143c65fe93ab14a6502))
* **agent:** host-provided SelectionGraph + granular selectable nodes for vibe-edit @W-23038638@ ([205981c](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/205981c1ee7ce1b25babd357c0a436a2202ecf78))
* **agent:** make all vibe-edit detail-view elements selectable @W-23038638@ ([5b3ccfa](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/5b3ccfa6244000755de6fa2cfaeb6379591c81d9))
* **agent:** make L1 description selectable, keep actions L2-only ([bf15ed1](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/bf15ed16d23eba27ccbb72c3f45ef67a38f7eced))
* **flow:** make Element Details inspector rows individually selectable for vibe-edit ([2ca206a](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/2ca206a494145a014df6c0a4969253a1121ba2d4))
* **flow:** onboard Flow plugin to vibe-edit selection @W-23420510@ ([680ab85](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/680ab853641b5c286050800f98ed2141491ecaf8))
* **schema:** forward selectableNodes from host so vibe-edit degrades when gated off @W-23038638@ ([ebed9d4](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/ebed9d4c3aa36a0ead26b09d628df42883ba652f))
* **schema:** select-to-edit pill placement + selected-row highlight @W-23038638@ ([8c167a0](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/8c167a060496e5dfed9c5a8e91d1ac7f9ff56425))
* **vibe-edit:** flexiPage adopts selectionGraph with deterministic ids (W-23038638) ([f941249](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/f94124995ef9a29496c70c8b0ab9d94c085b21ae))
* **vibe-edit:** schema adopts selectionGraph — parser emits nodes, deterministic ids (W-23038638) ([6e7d63d](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/commit/6e7d63d885301205e1ed3e1199858098342c3268))



# [1.5.0](https://github.com/forcedotcom/salesforce-metadata-visualizer-support/compare/v1.4.0...v1.5.0) (2026-07-22)



