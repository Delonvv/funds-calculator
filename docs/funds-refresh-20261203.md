# СПК и фонды — сверка 03.12.2026

## СПК и автоматические данные

Реальный штатный запуск https://github.com/Delonvv/funds-calculator/actions/runs/47094442374 успешно завершён: 38 тикеров, предупреждений нет. RUSFAR — 13,71% на 03.12.2026; получение 11:17:49 UTC. Источник: https://iss.moex.com/iss/engines/stock/markets/index/securities/RUSFAR.json . Котировки и биржевая история обновлены самим сборщиком; их даты не заменены датой ручной проверки. Автоматический коммит main — `3bb6f5a`.

По существующей формуле СПК RUSFAR минус комиссия сегмента: MM 8,71%, PRO 9,71%, Bronze/Silver 10,71%, Gold 11,71%, Diamond/Private 12,71%, сотрудники 13,71%. Это ориентиры до НДФЛ; расчётная модель и комиссии сегментов не изменены.

## СЧА

Проверены 37 фондов: 23 в каталоге и 14 аналогов. Прямой доступ к статистике УК и MOEX из локальной среды возвращал HTTP 503. MOEX успешно получен штатным сборщиком GitHub. Для последних СЧА доступны страницы Investfunds: https://investfunds.ru/ . Это вторичный источник. Проверка валюты выполнена по полю «Валюта фонда»; TGLD сохранён в USD, TCNY — в CNY, а не в пересчитанных рублях. Все даты оценки сохранены отдельно от даты сверки.

23 исторических значения дополнительно сопоставлены с доступной индексированной официальной статистикой https://t-capital-funds.ru/statistics/ : для биржевых фондов на 26.11.2026, для закрытых на 30.10.2026. Все совпали до копейки. Эти старые даты не выдаются за текущую публикацию УК. Более свежие значения в таблице ниже взяты из датированных публикаций Investfunds.

| Фонд | СЧА | Валюта | Дата оценки | Источник |
|---|---:|---|---|---|
| AKGD | 16272776343.44 | RUB | 2026-12-02 | https://investfunds.ru/funds/7589/ |
| AKME | 13323779415.90 | RUB | 2026-12-02 | https://investfunds.ru/funds/6575/ |
| AKMM | 336929060376.17 | RUB | 2026-12-02 | https://investfunds.ru/funds/8181/ |
| BOND | 1609946107.05 | RUB | 2026-12-02 | https://investfunds.ru/funds/8003/ |
| EQMX | 12513301857.40 | RUB | 2026-12-02 | https://investfunds.ru/funds/6073/ |
| GOLD | 21206984124.16 | RUB | 2026-12-02 | https://investfunds.ru/funds/6223/ |
| LQDT | 933108317222.80 | RUB | 2026-12-02 | https://investfunds.ru/funds/5973/ |
| OBLG | 9222105089.79 | RUB | 2026-12-02 | https://investfunds.ru/funds/5433/ |
| RU000A109KH9 | 2110407728.62 | RUB | 2026-12-02 | https://investfunds.ru/funds/7515/ |
| SBCB | 8634729845.09 | RUB | 2026-12-02 | https://investfunds.ru/funds/5395/ |
| SBGB | 4503155704.82 | RUB | 2026-12-02 | https://investfunds.ru/funds/5393/ |
| SBGD | 8260130763.06 | RUB | 2026-12-02 | https://investfunds.ru/funds/8293/ |
| SBMM | 413195272364.97 | RUB | 2026-12-02 | https://investfunds.ru/funds/7373/ |
| SBMX | 18460942786.99 | RUB | 2026-12-02 | https://investfunds.ru/funds/5247/ |
| SBRB | 25485328082.49 | RUB | 2026-12-02 | https://investfunds.ru/funds/5713/ |
| TBRU | 8808229691.53 | RUB | 2026-12-01 | https://investfunds.ru/funds/7067/ |
| TCNY | 28293479.57 | CNY | 2026-12-02 | https://investfunds.ru/funds/14479/ |
| TDIV | 938770120.57 | RUB | 2026-12-01 | https://investfunds.ru/funds/9585/ |
| TGLD | 174096359.00 | USD | 2026-12-02 | https://investfunds.ru/funds/6329/ |
| TIND | 3419615860.50 | RUB | 2026-11-30 | https://investfunds.ru/funds/13497/ |
| TIRA | 49835506.97 | RUB | 2026-12-02 | https://investfunds.ru/funds/14523/ |
| TITR | 287411986.12 | RUB | 2026-12-02 | https://investfunds.ru/funds/10421/ |
| TKVC | 1935723122.27 | RUB | 2026-11-30 | https://investfunds.ru/funds/10217/ |
| TKVM | 3125668800.05 | RUB | 2026-11-30 | https://investfunds.ru/funds/3925/ |
| TLCB | 11281038187.34 | RUB | 2026-12-01 | https://investfunds.ru/funds/9627/ |
| TLCN | 2959158748.85 | RUB | 2026-11-30 | https://investfunds.ru/funds/8536/ |
| TMON | 329962565398.70 | RUB | 2026-12-02 | https://investfunds.ru/funds/8628/ |
| TMOS | 13947661015.06 | RUB | 2026-12-01 | https://investfunds.ru/funds/6333/ |
| TOFZ | 4183389232.81 | RUB | 2026-12-02 | https://investfunds.ru/funds/11445/ |
| TPAY | 24329323426.26 | RUB | 2026-12-02 | https://investfunds.ru/funds/10745/ |
| TRBR | 668615971.32 | RUB | 2026-11-30 | https://investfunds.ru/funds/9037/ |
| TRND | 496019576.42 | RUB | 2026-12-02 | https://investfunds.ru/funds/11925/ |
| TRRE | 1145630804.41 | RUB | 2026-11-30 | https://investfunds.ru/funds/8001/ |
| TRUR | 17184393847.22 | RUB | 2026-12-02 | https://investfunds.ru/funds/5945/ |
| TSAV | 8532037224.34 | RUB | 2026-12-02 | https://investfunds.ru/funds/14053/ |
| TVEN | 2162923841.83 | RUB | 2026-11-30 | https://investfunds.ru/funds/11247/ |
| XSECUR | 5541104701.82 | RUB | 2026-12-01 | https://investfunds.ru/funds/14077/ |

## Ручная история стоимости пая

Обновлены девять снимков; более свежая биржевая история MOEX не заменяется данными Investfunds. Использованы строки изменения стоимости пая, а не строки роста общей СЧА. Выплаты отдельно не прибавлены. Для TPAY доходность без информации о выплатах не подставляется; у TIRA и TCNY ещё нет полного месяца торгов.

| Фонд | 1 месяц, % | 6 месяцев, % | 1 год, % | Валюта | Дата | Источник |
|---|---:|---:|---:|---|---|---|
| TGLD | -9.52 | -21.0 | -14.35 | USD | 2026-12-02 | https://investfunds.ru/funds/6329/ |
| TRBR | 3.13 | 15.22 | 8.83 | RUB | 2026-11-30 | https://investfunds.ru/funds/9037/ |
| TKVM | 1.28 | 4.45 | 19.9 | RUB | 2026-11-30 | https://investfunds.ru/funds/3925/ |
| TVEN | 0.75 | 4.87 | 10.42 | RUB | 2026-11-30 | https://investfunds.ru/funds/11247/ |
| RU000A109KH9 | -2.0 | -1.43 | 5.18 | RUB | 2026-12-02 | https://investfunds.ru/funds/7515/ |
| TIND | -0.08 | 3.22 | — | RUB | 2026-11-30 | https://investfunds.ru/funds/13497/ |
| TRRE | -0.23 | 2.7 | 6.52 | RUB | 2026-11-30 | https://investfunds.ru/funds/8001/ |
| TLCN | 0.27 | 3.13 | 7.23 | RUB | 2026-11-30 | https://investfunds.ru/funds/8536/ |
| TKVC | 0.36 | 2.31 | 4.85 | RUB | 2026-11-30 | https://investfunds.ru/funds/10217/ |

## Ограничения

Комиссии фондов, торговые регламенты и числовые прогнозы не переименованы в заново подтверждённые. Прямые страницы УК были недоступны; новые параметры без первичного подтверждения не добавлены. Даты прежней проверки таких условий сохранены в интерфейсе. Цена пая, размер СЧА, исторический прирост и прогноз — разные показатели.

Резервный снимок в HTML синхронизирован с JSON, чтобы при недоступности сети не возвращались старые СЧА. История прежних устранённых сетевых ошибок сохранена отдельно с исходной датой.

## Проверка перед публикацией

Полный `CHECK_CHROMIUM_PATH=/usr/bin/chromium node checks/run.mjs` завершён успешно. Проверки свежести `weeklyChecks` с реальной историей GitHub Actions: 111 успешных, 0 ошибок, включая отсутствие неуспешных обновлений main за 7 дней. Отдельно проверены 23 ссылки СЧА с валютами и датами, все сегменты СПК при RUSFAR 13,71%, обе темы, мобильная ширина 390 px и актуальный встроенный резерв СЧА при HTTP 503 для funds.json. Ошибок JavaScript и горизонтального переполнения не обнаружено.
