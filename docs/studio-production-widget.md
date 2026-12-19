# Studio & Production widget

1. Deploy the companion Laravel migration and production endpoints before enabling the widget.
2. In GigSaw Web, sign in, select your band, then Produzione. Create a project or import a JSON production export. The import format is { "title": "Album", "deadline": "2027-03-31", "tracks": [{ "id":"track-1","title":"Title","block":1,"done":[false,false,false,false,false,false,false],"notes":"","lyrics":"","audio":"","deadline":null }] }. Import only once; it creates a new project and does not overwrite existing projects.
3. The compact authenticated route is /widget/production/:bandId?project=:projectId. /widget/production lets the user select an authorized band. No API credentials, band access tokens, or private materials are included in the embed URL.
4. To embed, use an iframe pointing to the exact URL copied by the Produzione page and provide the same URL as a normal new-tab fallback. Browser third-party cookie/storage restrictions may require opening the widget directly and signing in. The widget is never a public anonymous data feed. Do not copy tokens into another site or enable broad CORS.
5. The backend checks active membership on every operation; checkboxes patch one stage and persist immediately. Recording sessions are ordinary GigSaw commitments, so they also appear in Agenda. The user must have access to any external linked file independently.

No CBT-specific identifiers or personal file URLs belong in this public repository.
