# Font Awesome Pro Solid

The application uses Font Awesome Pro Solid icons. Shared UI symbols should use
`app-symbol`; its legacy names map to Solid icon definitions in
`apps/web/src/app/shared/ui/fontawesome-solid-icon-registry.ts`.

For component-specific icons, import only the definitions you need:

```ts
import { faMusic } from '@fortawesome/pro-solid-svg-icons';
import { GigsawIconComponent } from '../../../shared/ui/gigsaw';

// Add GigsawIconComponent to the component's imports.
readonly musicIcon = faMusic;
```

```html
<app-gigsaw-icon [icon]="musicIcon" aria-hidden="true" />
```

For a meaningful standalone icon, supply `label="Music"`. Icons next to a text
label should stay decorative. Direct icon imports keep unused icons out of the
bundle; avoid registering the entire Solid collection.

Installing dependencies requires an authorized Font Awesome Pro package token.
For npm, set `FONTAWESOME_NPM_TOKEN` in the environment. pnpm does not expand
the token reference in the project `.npmrc`; configure its user-level auth
instead, without putting the token in the repository:

```sh
printf 'Font Awesome token: '; read -rs FA_TOKEN; printf '\n'
pnpm config set '//npm.fontawesome.com/:_authToken' "$FA_TOKEN"
unset FA_TOKEN
pnpm install
```
