# SS08.1 — OMSI sound model

Read-only synthetic fixture semantic projection, built on the existing sound reference reader. It validates a deliberately strict subset of sound.cfg: sound, loopsound, 3d, dir, viewpoint, trigger, noloop, volcurve and pnt. Unknown directives are reported, not executed; malformed recognized directives refuse the projection. No filesystem access, script execution, playback, mutation or export is enabled. Numeric bounds are conservative project policies, not simulator limits. Numeric announcement sources, comments mixed with parameters, arbitrary variable names, nonmonotonic curves and other real-world variants are not supported by this subset. Curve evaluation, runtime conditions and integration with the studio UI are later tasks.

Reference: https://openomsi.org/docs/formats/sounds/ (community reverse-engineering documentation, not proof of OMSI 2 compatibility).

CI: existing Core synthetic contracts glob includes the five new tests. SS07.3 Linux 296/296, Windows 295/296 (native network AppContainer failure); visual laboratory passed. No security gate waiver.
