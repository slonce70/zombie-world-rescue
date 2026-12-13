# Випуск вебгри

[Кандидат v810 і результати перевірок](docs/release-v810.md) · [Сумісність хмарних профілів](docs/save-v800.md)

У v810 спершу перевіряємо й оновлюємо сервер, потім клієнт. Протокол кооперативу 30 вимагає однакової версії в обох клієнтів. Архів сайту не містить коду розгортання воркера. Публікація з main відбувається автоматично після обох перевірок CI.

## 1. Підготовка

```bash
git status --short --branch
npm ci
npx playwright install chromium
node test/version-sync.mjs
node test/sw-cache.mjs
npm run build
node test/pwa-upgrade.mjs
node test/_mixed-versions.mjs
npm run test:front
```

Номер має збігатися у `version.json`, `src/main.js` (`APP_VERSION`) і `sw.js` (`CACHE`). `PROTO_VERSION` змінюється лише при зміні wire format.

Команда `npm run build` створює `dist/` з ресурсів `SHELL`, додає ліцензії, зображення для поширення та сервіс-воркер із контрольними сумами. Публікуємо цю папку. Для локальної перевірки з окремою адресою слугує `python3 test/_serve.py 8898 127.0.0.1 dist`. За цієї умови `ZR_PORT=8898 node test/mobile-web.mjs` проходить мобільний шлях із пакета. Для перевірки оновлення потрібна історія з комітом `9fd1c99`.

## 2. Локальні гейти

```bash
node test/regional-cast.mjs
node test/district-layout.mjs --all
node test/street-passages.mjs --all
node test/district-walk.mjs --guided --complete --all --shutdown
node test/district-walk.mjs --wall --complete --all CHN
node test/hidden-friends.mjs --all
node test/campaign-reload.mjs
node test/coop-districts.mjs
node test/coop-wall.mjs
node test/cast-integration.mjs
node test/cast-motion.mjs
node test/pwa-offline.mjs
node test/mobile-web.mjs
node test/coop-nick.mjs
node test/coop-damage.mjs
node test/coop-sunny.mjs
node test/cloudsave-conflict.mjs
SLOW=2 node test/cloudsave.mjs
node test/save-migration.mjs
node test/i18n-parity.mjs
SLOW=2 node test/coop-elite.mjs
```

Повна soak-батарея та реальний UKR playthrough запускаються лише вручну через `workflow_dispatch`
(розкладу в workflow немає); вони не блокують production deploy через довгі мережеві та
real-combat сценарії:

```bash
for i in 0 1 2 3; do SHARD_INDEX=$i SHARD_TOTAL=4 SLOW=4 node test/release.mjs || exit 1; done
for i in 0 1 2 3; do SHARD_INDEX=$i SHARD_TOTAL=4 SLOW=4 RETRY=1 node test/coop-release.mjs || exit 1; done
SLOW=4 node test/e2e.mjs
```

## 3. PR і Worker

Після зеленого PR зафіксувати поточний Worker deployment ID, потім із перевіреного PR head:

```bash
sha=$(git rev-parse --short HEAD)
version=$(node -p "require('./version.json').v")
cd worker
npx wrangler deploy --tag "v$version" --message "v$version $sha"
```

Worker має бути backward-compatible з попереднім клієнтом. При production-регресії виконати `npx wrangler rollback <previous-version-id>`.

## 4. Gated Pages deploy

Перед першим merge із custom workflow один раз перемкнути Pages:

```bash
gh api repos/slonce70/zombie-world-rescue/pages -X PUT -f build_type=workflow
gh api repos/slonce70/zombie-world-rescue/pages --jq .build_type
```

Push у `main` (і будь-який PR) запускає рівно дві блокуючі джоби — `quick` і `smoke`.
`deploy-pages` має `needs: [quick, smoke]`, тобто стартує лише після успіху обох.

- **`quick`** перевіряє узгодженість версії, оболонку сервісного воркера, переклади, схему й API спільноти. До завдання входять тести доменної логіки, реле та збережень. Ліміт 12 хвилин. Chromium не потрібний.
- **`smoke`** запускає Chromium і перевіряє геометрію персонажів, зміну деталізації, глобус, вхід до рівня, керування, поведінку, міграцію збережень, дуель дня і розміщення декорацій. Ліміт 20 хвилин.

Джоби `campaign-routes`, `upgrade`, `expedition`, `front`, `e2e`, `release-gate` і `coop-gate` **не блокують деплой**: усі вони
під `if: github.event_name == 'workflow_dispatch'` і запускаються лише вручну. Перед ручним
release/tag вони мають бути зеленими — це відповідальність релізера, а не CI.

## 5. Production acceptance

```bash
curl -fsS "https://slonce70.github.io/zombie-world-rescue/version.json?ts=$(date +%s)"
cd worker && npx wrangler deployments list
```

Перевірити запуск гри без console errors, створення/вхід у кооп-кімнату та санітизацію тимчасового lobby profile. Тимчасові lobby-записи мають зникнути після TTL.

## 6. Tag і GitHub Release

Тільки після live-перевірки:

```bash
version=$(node -p "require('./version.json').v")
git tag "v$version"
git push origin "v$version"
gh release create "v$version" --target main --title "v$version — Сонячне" --notes-file CHANGELOG.md --latest
```

Для аварійного виправлення Pages не зменшувати версію cache: зробити revert, підняти номер і випустити наступний patch через ті самі гейти.
