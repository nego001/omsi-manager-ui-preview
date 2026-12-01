# Negresco Telemetry Bridge v1 (R05.5D.2)

Experimental source plugin for openOMSI; not the legacy OMSI 2 DLL system. Requires the documented Lua bus API (bus.state, bus.file, bus.get_vars, introduced 0.2.22) and UDP send. No installation is automatic.

1. Review negresco-telemetry-bridge.lua. Optionally edit custom_names to include up to 16 exact numeric script variable names from the selected vehicle map. Empty by default.
2. Copy the Lua file manually into the openOMSI player plugins directory according to the upstream installation guide; enable plugins only if you trust the code.
3. From react-prototype, run `node scripts/openomsi-advanced-bridge.mjs --seconds 120`.
4. Launch the simulator, enter a vehicle and drive normally. The receiver listens on 127.0.0.1:47836 only. Ctrl+C ends reception; remove or disable the Lua plugin separately to stop its timer.

Game-time sampling every 0.1 s (nominal 10 Hz). During pause or missing sender, silence is not a zero measurement. Restart receiver after plugin reload if sequence regresses. UDP is lossy and unauthenticated; another local program can forge packets. No automatic control, playback, variable writes, external network, native access or vehicle file changes. Plain Lua plugins have broader host-granted permissions than their code uses; this source requests no native mode. Relative bus label is not proof of vehicle identity. Custom variables are producer-defined and do not prove actual audio output. Pedal range 0..1 assumed by receiver contract; any out-of-range packet is rejected rather than normalized. Real simulator compatibility, Lua execution and dashboard remain pending.

Official documentation:
- https://openomsi.org/docs/plugin-api/players-bus/
- https://openomsi.org/docs/plugin-api/local-udp/
- https://openomsi.org/docs/plugins/how-a-plugin-runs/
- https://openomsi.org/docs/plugins/installing-and-managing-plugins/
