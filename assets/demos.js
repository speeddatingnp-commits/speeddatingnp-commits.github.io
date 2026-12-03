(() => {
    "use strict";

    const numberFormat = new Intl.NumberFormat("ru-BY", { maximumFractionDigits: 2 });
    const moneyFormat = new Intl.NumberFormat("ru-BY", { style: "currency", currency: "BYN" });
    const format = (value) => numberFormat.format(value);
    const money = (value) => moneyFormat.format(value);
    const normalize = (value) => value.toLowerCase().replaceAll("ё", "е");
    const lines = (value) => value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const quote = (value, length = 180) => value.length > length ? value.slice(0, length).trimEnd() + "…" : value;

    class InputError extends Error {
        constructor(field, message) {
            super(message);
            this.field = field;
        }
    }

    function element(tag, content) {
        const node = document.createElement(tag);
        if (content !== undefined) node.textContent = content;
        return node;
    }

    function facts(rows) {
        const list = element("dl");
        list.className = "demo-facts";
        for (const [label, content] of rows) {
            const item = element("div");
            item.append(element("dt", label), element("dd", content));
            list.append(item);
        }
        return list;
    }

    function section(title, content) {
        const block = element("section");
        block.append(element("h4", title));
        if (typeof content === "string") block.append(element("p", content));
        else block.append(content);
        return block;
    }

    function list(items, ordered = false) {
        const result = element(ordered ? "ol" : "ul");
        for (const item of items) result.append(element("li", item));
        return result;
    }

    function table(headings, rows) {
        const wrapper = element("div");
        wrapper.className = "demo-table";
        const tableNode = element("table");
        const head = tableNode.createTHead().insertRow();
        for (const heading of headings) {
            const cell = element("th", heading);
            cell.scope = "col";
            head.append(cell);
        }
        const body = tableNode.createTBody();
        for (const row of rows) {
            const target = body.insertRow();
            for (const value of row) target.insertCell().textContent = value;
        }
        wrapper.append(tableNode);
        return wrapper;
    }

    const routes = [
        [/останов|авари|не работает|ошибк[аи]?\s+[a-zа-я]?\d|сломал|поломк/iu,
            "Технический сбой", "Дежурный инженер",
            "Укажите код оборудования, время сбоя и текст ошибки. Передадим сообщение дежурному инженеру."],
        [/достав|отгруз|трек|получени[ея]/iu,
            "Статус доставки", "Координатор отгрузок",
            "Уточните номер заказа и дату подтверждения, чтобы координатор мог проверить статус."],
        [/цен[ауеы]|стоимост|прайс|смет|бюджет|купить|запрос.{0,10}цен/iu,
            "Запрос цены", "Менеджер по продажам",
            "Уточните позиции, количество и нужную дату поставки. По этим данным подготовим предложение."],
        [/оплат|платеж|платёж|сч[её]т|акт|договор/iu,
            "Расчёты и документы", "Координатор по документам",
            "Пришлите номер заказа или документа и уточните, какой вопрос нужно проверить."],
        [/претенз|брак|возврат|проблем/iu,
            "Претензия или возврат", "Служба поддержки",
            "Понадобятся номер заказа и описание проблемы. Их уточнит специалист поддержки."],
    ];

    function routeFor(message) {
        const [, topic, owner, reply] = routes.find(([pattern]) => pattern.test(message)) || [
            null, "Требуется уточнение", "Оператор входящей очереди",
            "Подскажите, какой результат вы хотите получить и к какому сроку.",
        ];
        const urgency = /срочн|авария|останов|критич|немедлен/i.test(message)
            ? "Срочная · проверить вне очереди" : "Обычная · по порядку поступления";
        return { topic, owner, reply, urgency };
    }

    function triage({ channel, message }) {
        const { topic, owner, reply, urgency } = routeFor(message);
        return [
            facts([["Канал", channel], ["Тема", topic], ["Срочность", urgency], ["Исполнитель", owner]]),
            section("Фрагмент сообщения", quote(message)),
            section("Черновик ответа", reply),
        ];
    }

    const salesStages = [
        [/дорог|дорож|бюджет|дешев|дешёв|скидк|стоит|цена/iu, "Сравнение цены", "Обсуждает бюджет",
            "Уточните верхнюю границу бюджета и обязательные условия. Сверьте цену двух вариантов с одинаковым объёмом.",
            "Зафиксировать бюджет и отправить варианты с различиями в составе."],
        [/срок|когда|срочн|успе|достав/iu, "Проверка условий", "Проверяет сроки",
            "Спросите, какая дата критична. Сверьте наличие и отдельно назовите срок отправки и срок доставки.",
            "Подтвердить доступную дату перед обещанием."],
        [/договор|оформ|оплачу|оплатим|сч[её]т|бер[её]м|готовы/iu, "Оформление", "Готов перейти к заказу",
            "Подтвердите позиции, объём и реквизиты, чтобы подготовить черновик документов.",
            "Проверить реквизиты и согласовать ответственного за документы."],
        [/сравн|подума|конкур|выбира|друг[иоу]/iu, "Сравнение вариантов", "Выбирает между предложениями",
            "Спросите, по каким критериям сравниваются предложения. Дайте сопоставимые характеристики.",
            "Договориться, когда клиент вернётся к сравнению."],
    ];

    function sales({ message }) {
        const [, stage, signal, reply, next] = salesStages.find(([pattern]) => pattern.test(message)) || [
            null, "Уточнение запроса", "Пока мало деталей",
            "Уточните задачу, обязательные условия и нужную дату.",
            "Записать критерии выбора и предложить следующий контакт.",
        ];
        return [facts([["Стадия", stage], ["Сигнал", signal]]), section("Реплика покупателя", quote(message)),
            section("Возможный ответ", reply), section("Следующий шаг", next)];
    }

    function extractFields(message) {
        return [
            ["Номер", message.match(/(?:сч[её]т|заказ|заявка)\s*(?:№|#|N[oо]\.?)\s*([\p{L}\p{N}][\p{L}\p{N}./-]*)/iu)?.[1]],
            ["Компания", message.match(/(?:компания|организация|покупатель|поставщик)\s*[:—]\s*([^\n;]+)/iu)?.[1]],
            ["Позиция", message.match(/(?:позиция|товар|услуга|предмет)\s*[:—]\s*([^\n;]+)/iu)?.[1]],
            ["Количество", message.match(/кол(?:ичество|[.-]?во|\.)\s*[:—]?\s*(\d+(?:[.,]\d+)?(?:\s*(?:шт\.?|кг|ед\.?|компл\.?))?)/iu)?.[1]
                || message.match(/\b(\d+(?:[.,]\d+)?\s*(?:шт\.?|кг|ед\.?|компл\.?))/iu)?.[1]],
            ["Сумма", message.match(/(?:сумма|итого)\s*[:—]\s*([^\n;]+)/iu)?.[1]
                || message.match(/\b(\d(?:[\d ]*\d)?(?:[.,]\d{1,2})?\s*(?:BYN\b|бел\.\s*руб\.?))/iu)?.[1]],
            ["Срок", message.match(/(?:срок|дата поставки)\s*[:—]\s*([^\n;]+)/iu)?.[1]
                || message.match(/\b(\d{1,2}[./]\d{1,2}[./]\d{2,4}|\d{4}-\d{2}-\d{2})\b/u)?.[1]],
            ["Контакт", message.match(/(?:контакт|телефон|почта)\s*[:—]\s*([^\n;]+)/iu)?.[1]
                || message.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/iu)?.[0]],
        ].map(([label, value]) => [label, value?.trim()]);
    }

    function missingFields(rows) {
        return rows.filter(([, value]) => !value).map(([label]) => label);
    }

    function extract({ message }) {
        const fields = extractFields(message);
        const found = fields.filter(([, value]) => value);
        const missing = missingFields(fields);
        return [
            found.length ? facts(found) : element("p", "Поля не распознаны. Добавьте подписи «Компания», «Позиция» или «Сумма» перед значениями."),
            section("Поля для уточнения", missing.length ? list(missing) : "Все поля найдены. Сверьте их с исходным текстом."),
        ];
    }

    const operations = {
        "Закупка материалов": {
            main: ["Дт 10", "Кт 60"], tax: ["Дт 18", "Кт 60"],
            documents: ["Накладная или акт приёмки", "Счёт и подтверждение условий поставки"],
            check: "Уточнить, какие документы подтверждают приобретение и входной НДС.",
        },
        "Реализация услуг": {
            main: ["Дт 62", "Кт 90-1"], tax: ["Дт 90-2", "Кт 68"],
            documents: ["Договор и акт оказанных услуг", "Расчёт по согласованной ставке"],
            check: "Сверить дату оказания услуги, налоговую базу и применимую ставку.",
        },
        "Оплата поставщику": {
            main: ["Дт 60", "Кт 51"],
            documents: ["Платёжное поручение", "Выписка банка", "Документ, по которому проведена оплата"],
            check: "Сопоставить платёж с задолженностью или авансом по договору. Для этой учебной проводки отдельно НДС не начисляется.",
        },
    };

    function accounting({ operation, amount, tax }) {
        const scenario = operations[operation];
        const net = Math.round(Number(amount) * 100);
        const taxAmount = scenario.tax ? Math.round(net * Math.round(Number(tax) * 100) / 10_000) : 0;
        const total = net + taxAmount;
        const rows = [[...scenario.main, money((operation === "Реализация услуг" ? total : net) / 100)]];
        if (scenario.tax && taxAmount > 0) rows.push([...scenario.tax, money(taxAmount / 100)]);
        const details = scenario.tax
            ? [["Сумма до НДС", money(net / 100)], ["НДС по введённой ставке", money(taxAmount / 100)], ["Сумма с НДС", money(total / 100)]]
            : [["Сумма платежа", money(total / 100)]];
        return [facts(details), table(["Дебет", "Кредит", "Сумма"], rows),
            section("Документы для сверки", list(scenario.documents)), section("Вопрос бухгалтеру", scenario.check)];
    }

    const clauseRules = [
        [/предоплат|аванс|оплат|плат[её]ж/iu, "Оплата",
            ["Проверьте, привязана ли оплата к конкретному результату и подтверждающему документу.",
                "Уточнить размер аванса, срок окончательного расчёта и основание для возврата."],
            ["Проверьте, от какой даты отсчитывается срок оплаты и кто оформляет документы.",
                "Указать срок платежа с даты подписания акта и порядок действий при задержке."]],
        [/при[её]мк|подписан.{0,18}акт|мотивирован|закрывающ/iu, "Приёмка",
            ["Уточните, сколько времени отведено на проверку результата и как направить замечания.",
                "Закрепить срок проверки, канал для замечаний и порядок повторной приёмки."],
            ["Проверьте, как подтверждается передача результата и кто принимает замечания.",
                "Уточнить состав передаваемых материалов, подтверждение получения и срок ответа."]],
        [/срок|дедлайн|поставк|календар/iu, "Сроки",
            ["Проверьте, можно ли однозначно определить дату поставки или завершения работ.",
                "Записать дату или событие начала отсчёта, длительность и способ согласования переноса."],
            ["Проверьте, какие исходные материалы и согласования влияют на даты.",
                "Перечислить зависимости от заказчика и порядок пересчёта срока при задержке."]],
        [/неустой|штраф|пен[яию]|ответствен|расторж|односторон/iu, "Ответственность и прекращение",
            ["Уточните, как подтвердить нарушение и какие действия доступны обеим сторонам.",
                "Описать основания, срок уведомления и конечный расчёт при прекращении работ."],
            ["Уточните события, при которых начисляется штраф, и порядок проверки суммы.",
                "Указать базу расчёта, период начисления, предел и срок для устранения нарушения."]],
    ];

    function legal({ side, agreement }) {
        const perspective = side === "Заказчик" ? 2 : 3;
        const clauses = agreement.split(/\n+|(?<=[.!?;])\s+(?=[А-ЯЁA-Z])/u)
            .map((clause) => clause.trim()).filter(Boolean);
        const reviews = clauseRules.flatMap((rule) => {
            const [pattern, name] = rule;
            const matching = clauses.filter((clause) => pattern.test(clause));
            if (!matching.length) return [];
            const [question, proposal] = rule[perspective];
            return [section(name, facts([
                ["Фрагменты договора", matching.slice(0, 3).map((clause) => quote(clause, 200)).join(" • ")],
                ["Что проверить", question], ["Вариант уточнения для юриста", proposal],
            ]))];
        });
        return [facts([["Позиция", side]]), ...reviews.length ? reviews : [element("p",
            "По ключевым словам пунктов не найдено. Вставьте условия об оплате, приёмке, сроках или ответственности.")]];
    }

    function hr({ resume, skills }) {
        const requirements = [...new Map(skills.split(/[,;\n]+/).map((skill) => skill.trim()).filter(Boolean)
            .map((skill) => [normalize(skill), skill])).values()];
        if (!requirements.length || requirements.length > 16) {
            throw new InputError("skills", "Укажите от 1 до 16 навыков, разделённых запятыми.");
        }
        const sentences = resume.split(/(?<=[.!?])\s+|\r?\n/).filter(Boolean);
        const results = requirements.map((skill) => {
            const search = normalize(skill).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const term = new RegExp("(^|[^\\p{L}\\p{N}])" + search + "(?=$|[^\\p{L}\\p{N}])", "u");
            const evidence = sentences.find((sentence) => term.test(normalize(sentence)));
            return [skill, evidence];
        });
        return [
            table(["Навык", "Фрагмент резюме"], results.map(([skill, evidence]) => [skill, evidence ? quote(evidence, 160) : "Упоминание не найдено"])),
            section("Вопросы на интервью", list(results.map(([skill, evidence]) => evidence
                ? `Как вы применяли «${skill}» в этом проекте и какой результат получили?`
                : `Есть ли у вас пример применения «${skill}»? Что входило в вашу задачу?`))),
        ];
    }

    function marketing({ offer, benefit, audience }) {
        return [
            section("Для кого проверить сообщение", list([
                audience, `Сотрудники, которые готовят материалы для аудитории «${audience}»`,
                `Лица, которые согласуют внедрение «${offer}» для этой команды`,
            ])),
            section("Варианты формулировок", facts([
                ["Заголовок для сайта", `${offer} — ${benefit}`],
                ["Объявление", `${offer} для аудитории «${audience}». Результат, который можно проверить на примере: ${benefit}.`],
                ["Тема письма", `Как проверить «${offer}» на вашем процессе`],
            ])),
            section("Как сравнить", "Покажите варианты одной аудитории с одинаковым призывом и сравните долю переходов к примеру."),
        ];
    }

    function decimal(value, precision) {
        const normalized = value.replace(",", ".");
        if (!/^[+-]?\d+(?:\.\d+)?$/u.test(normalized) || (normalized.split(".")[1]?.length ?? 0) > precision) return NaN;
        return Number(normalized);
    }

    function insights({ metric, periods }) {
        const values = lines(periods);
        if (values.length < 2 || values.length > 24) {
            throw new InputError("periods", "Укажите от 2 до 24 периодов.");
        }
        const periodsSeen = new Set();
        const entries = values.map((line, index) => {
            const match = line.match(/^([^:]+):\s*(.+)$/u);
            const period = match?.[1].trim();
            const value = match ? decimal(match[2].trim(), 2) : NaN;
            if (!period || !Number.isFinite(value) || Math.abs(value) > 1_000_000_000) {
                throw new InputError("periods", `Строка ${index + 1}. Укажите период и число, например «Январь: 14,5».`);
            }
            const key = normalize(period);
            if (periodsSeen.has(key)) throw new InputError("periods", `Период «${period}» повторяется.`);
            periodsSeen.add(key);
            return { period, value };
        });
        const first = entries[0];
        const last = entries.at(-1);
        const change = Math.round((last.value - first.value) * 100) / 100;
        const differences = entries.slice(1).map((entry, index) => ({
            ...entry, difference: Math.round((entry.value - entries[index].value) * 100) / 100,
        }));
        const largest = differences.reduce((best, entry) =>
            Math.abs(entry.difference) > Math.abs(best.difference) ? entry : best);
        const forDisplay = (value) => (value > 0 ? "+" : "") + format(value);
        const baseline = first.value === 0 ? "Нулевое начальное значение"
            : forDisplay(change / Math.abs(first.value) * 100) + " %";
        const trend = change > 0 ? "выше начального" : change < 0 ? "ниже начального" : "совпадает с начальным";
        return [
            facts([["Показатель", metric], ["Изменение за весь период", `${forDisplay(change)} · ${baseline}`],
                ["Наибольший сдвиг между периодами", `${largest.period} · ${forDisplay(largest.difference)}`]]),
            table(["Период", "Значение", "Изменение"], [
                [first.period, format(first.value), "—"],
                ...differences.map(({ period, value, difference }) => [period, format(value), forDisplay(difference)]),
            ]),
            section("Динамика", `Значение за период «${last.period}» ${trend}. Проверьте события, которые могли повлиять на показатель в период «${largest.period}».`),
        ];
    }

    function priority({ tasks }) {
        const rows = lines(tasks);
        if (!rows.length || rows.length > 20) throw new InputError("tasks", "Укажите от 1 до 20 задач.");
        const priorities = rows.map((line, index) => {
            const parts = line.split("|").map((part) => part.trim());
            const [title, impact, effort] = parts;
            if (parts.length !== 3 || !title || !/^[1-5]$/u.test(impact) || !/^[1-5]$/u.test(effort)) {
                throw new InputError("tasks", `Строка ${index + 1}. Укажите название, эффект и усилия целыми числами от 1 до 5.`);
            }
            const outcome = Number(impact);
            const cost = Number(effort);
            const reason = outcome >= 4
                ? (cost <= 2 ? "Высокий эффект при малых усилиях" : "Высокий эффект, обсудить ресурсы")
                : (cost <= 2 ? "Небольшая работа, проверить ценность" : "Сначала уточнить ожидаемый эффект");
            return { title, outcome, cost, score: outcome / cost, reason };
        });
        priorities.sort((first, second) => second.score - first.score || second.outcome - first.outcome);
        return [
            table(["Задача", "Эффект", "Усилия", "Балл"], priorities.map(
                ({ title, outcome, cost, score }) => [title, outcome, cost, format(score)])),
            section("Обоснование порядка", list(priorities.map(({ title, reason }) => `${title} — ${reason.toLowerCase()}.`), true)),
            element("p", "Балл = эффект ÷ усилия. При равном балле выше стоит задача с большим эффектом."),
        ];
    }

    function roadmap({ goal, criterion, weeks }) {
        const totalWeeks = Number(weeks);
        const discovery = Math.max(1, Math.floor(totalWeeks / 4));
        const pilot = Math.max(1, Math.floor(totalWeeks / 4));
        const buildEnd = totalWeeks - pilot;
        function range(start, end) {
            return start === end ? String(start) : `${start}–${end}`;
        }
        return [
            facts([["Цель", goal], ["Критерий пилота", criterion]]),
            table(["Недели", "Этап", "Критерий перехода"], [
                [range(1, discovery), "Разбор исходного процесса", "Есть владелец процесса, текущий замер и примеры входных данных."],
                [range(discovery + 1, buildEnd), "Сборка рабочего сценария", "Сценарий проходит на согласованном наборе примеров. Ошибки попадают на ручную проверку."],
                [range(buildEnd + 1, totalWeeks), "Замер на пилоте", `Владелец подтвердил выполнение критерия «${criterion}».`],
            ]),
            section("Риски и контроль", list([
                "По первой неделе проверьте доступность данных и участие владельца процесса.",
                "Заранее добавьте в пилот неоднозначные и неполные входные данные.",
                "Сравните результат с исходным замером на сопоставимом объёме.",
            ])),
        ];
    }

    function roi({ frequency, minutes, rate, automation }) {
        const total = Number(frequency) * Number(minutes) / 60;
        const saved = total * Number(automation) / 100;
        const remaining = total - saved;
        return [
            facts([["Высвобождается в месяц", `${format(saved)} ч`], ["Эквивалент по введённой ставке", `${money(saved * Number(rate))} / мес.`],
                ["До автоматизации", `${format(total)} ч`], ["Остаётся вручную", `${format(remaining)} ч`]]),
            section("Расчёт", `${format(Number(frequency))} операций × ${format(Number(minutes))} мин ÷ 60 × ${format(Number(automation))} %.`),
        ];
    }

    function docs({ question }, tool) {
        const tokens = normalize(question).match(/[\p{L}\p{N}]+/gu) || [];
        const matches = [...tool.querySelectorAll("[data-keywords]")].map((source) => {
            const keywords = source.dataset.keywords.split(" ");
            const score = keywords.filter((word) => tokens.some((token) => token.startsWith(word))).length;
            return { source, score };
        }).filter(({ score }) => score > 0).sort((first, second) => second.score - first.score);
        if (!matches.length) {
            return [element("p", "В учебной базе нет совпадений. Спросите об отгрузке, возврате, резерве или аварийном ремонте.")];
        }
        return matches.map(({ source }) => {
            const block = section(source.querySelector("h3").textContent, source.querySelector("p").textContent);
            const link = element("a", "Открыть источник");
            link.href = "#" + source.id;
            link.addEventListener("click", () => {
                source.closest("details").open = true;
                source.focus();
            });
            block.append(link);
            return block;
        });
    }

    function requests({ channel, message }) {
        const fields = extractFields(message);
        const values = new Map(fields);
        const { topic, owner, reply, urgency } = routeFor(message);
        const missing = missingFields(fields.filter(([label]) => ["Номер", "Количество", "Контакт"].includes(label)));
        const subject = values.get("Позиция") || values.get("Номер") || quote(message, 90);
        const named = fields.filter(([, value]) => value);
        return [
            section("Сводка", `${channel} · ${topic} · ${subject}`),
            facts([["Ответственный", owner], ["Срочность", urgency], ...named]),
            section("Черновик действий", list([
                `Создать карточку темы «${topic}» в общей очереди.`,
                missing.length ? `Запросить недостающие сведения: ${missing.join(", ").toLowerCase()}.` : "Сверить номер, количество и контакт с исходным сообщением.",
                reply,
            ], true)),
        ];
    }

    const auditChanges = {
        "Повторный ввод": [
            "Сверьте, где одни и те же поля переносятся из сообщения в таблицу и далее в карточку.",
            "Собрать поля один раз и передать их в карточку. Оператор подтверждает спорные значения.",
            "На пяти случаях измерьте время повторного ввода и запишите поля, которые вводятся дважды.",
        ],
        "Ожидание согласования": [
            "Проверьте, кто получает запрос на согласование, какой у него срок и видят ли коллеги текущий статус.",
            "Создать очередь согласований со сроком и владельцем. Просроченные задачи отметить для ручного разбора.",
            "Для пяти случаев запишите время отправки на согласование и время ответа.",
        ],
        "Ошибки в данных": [
            "Проверьте, в какой момент обнаруживаются неполные поля, дубли или противоречащие друг другу значения.",
            "Проверить поля при вводе. Записи с пропусками отправить владельцу в очередь исправлений.",
            "Возьмите пять ошибок и отметьте, какие из них можно заметить до передачи следующему исполнителю.",
        ],
        "Потеря обращений": [
            "Найдите каналы, где входящий запрос остаётся без номера, владельца или подтверждения получения.",
            "Включить все каналы в одну очередь и назначать владельца каждой карточке.",
            "Сверьте пять исходных сообщений с журналом и отметьте, когда каждое получило владельца.",
        ],
    };

    function audit({ process, steps, problem, volume }) {
        const current = lines(steps);
        if (current.length < 2 || current.length > 20) {
            throw new InputError("steps", "Укажите от 2 до 20 шагов, по одному на строку.");
        }
        const [bottleneck, pilot, next] = auditChanges[problem];
        return [
            facts([["Процесс", process], ["Объём для недельного замера", format(Number(volume))], ["Переходов между текущими шагами", current.length - 1]]),
            section("Текущий порядок", list(current, true)),
            section("Узкое место · " + problem.toLowerCase(), bottleneck),
            section("Схема пилота", list([
                `Вход: ${current[0]}`,
                pilot,
                `Контроль завершения: ${current.at(-1)}`,
            ], true)),
            section("Первый шаг", next),
        ];
    }

    function invoice({ seller, buyer, invoice: number, items }) {
        const entries = lines(items);
        if (!entries.length || entries.length > 20) throw new InputError("items", "Укажите от 1 до 20 позиций.");
        const rows = entries.map((line, index) => {
            const parts = line.split("|").map((part) => part.trim());
            const [title, units, price] = parts;
            const quantity = parts.length === 3 ? decimal(units, 2) : NaN;
            const unitPrice = parts.length === 3 ? decimal(price, 2) : NaN;
            if (!title || !(quantity > 0 && quantity <= 100_000) || !(unitPrice >= 0 && unitPrice <= 100_000)) {
                throw new InputError("items", `Строка ${index + 1}. Укажите название, количество больше 0 и цену от 0. Для каждого числа допустимы до 2 знаков после запятой и максимум 100 000.`);
            }
            const cents = Math.round(Math.round(quantity * 100) * Math.round(unitPrice * 100) / 100);
            return { title, quantity, unitPrice, cents };
        });
        const total = money(rows.reduce((sum, row) => sum + row.cents, 0) / 100);
        const heading = `Учебный черновик счёта № ${number}`;
        const columns = ["Позиция", "Кол-во", "Цена", "Сумма"];
        const display = rows.map(({ title, quantity, unitPrice, cents }) =>
            [title, format(quantity), money(unitPrice), money(cents / 100)]);
        const plainText = [
            heading, "", "Поставщик: " + seller, "Покупатель: " + buyer, "",
            columns.join(" | "), ...display.map((row) => row.join(" | ")), "", "Итого: " + total, "",
            "Учебный пример Zrabi", "",
        ].join("\n");
        const download = element("button", "Скачать черновик · TXT");
        download.type = "button";
        download.className = "demo-sample";
        download.addEventListener("click", () => {
            const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const link = element("a");
            link.href = url;
            link.download = "zrabi-invoice-draft.txt";
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
        return [
            section(heading, facts([["Поставщик", seller], ["Покупатель", buyer], ["Итого", total]])),
            table(columns, display), download,
        ];
    }

    const handlers = {
        triage, sales, extract, accounting, legal, hr, marketing, insights, priority,
        roadmap, roi, docs, zayavki: requests, "mini-audit": audit, invoice,
    };

    const fileLimit = 2 * 1024 * 1024;
    const textLimit = 5000;
    const utf8 = new TextDecoder("utf-8", { fatal: true });

    // The DOCX central directory locates the document XML without expanding other entries.
    function documentEntry(bytes) {
        const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        const endSignature = 0x06054b50;
        let end = bytes.length - 22;
        for (; end >= Math.max(0, bytes.length - 65_557); end--) {
            if (data.getUint32(end, true) === endSignature && end + 22 + data.getUint16(end + 20, true) === bytes.length) break;
        }
        if (end < 0 || end < bytes.length - 65_557) throw new Error("Не удалось открыть структуру DOCX.");
        const count = data.getUint16(end + 10, true);
        let offset = data.getUint32(end + 16, true);
        for (let index = 0; index < count; index++) {
            if (offset + 46 > end || data.getUint32(offset, true) !== 0x02014b50) break;
            const nameLength = data.getUint16(offset + 28, true);
            const extraLength = data.getUint16(offset + 30, true);
            const commentLength = data.getUint16(offset + 32, true);
            if (offset + 46 + nameLength + extraLength + commentLength > end) break;
            const name = utf8.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
            if (name === "word/document.xml") {
                const flag = data.getUint16(offset + 8, true);
                const method = data.getUint16(offset + 10, true);
                const size = data.getUint32(offset + 20, true);
                const expanded = data.getUint32(offset + 24, true);
                const local = data.getUint32(offset + 42, true);
                if (flag & 1 || expanded > fileLimit || local + 30 > offset || data.getUint32(local, true) !== 0x04034b50) {
                    throw new Error("DOCX зашифрован, слишком велик или повреждён.");
                }
                const start = local + 30 + data.getUint16(local + 26, true) + data.getUint16(local + 28, true);
                if (start + size > offset) throw new Error("Не удалось прочитать данные DOCX.");
                return { method, expanded, compressed: bytes.subarray(start, start + size) };
            }
            offset += 46 + nameLength + extraLength + commentLength;
        }
        throw new Error("В DOCX не найден обычный текст документа.");
    }

    async function unpackDocument({ method, expanded, compressed }) {
        if (method === 0 && compressed.length === expanded) return utf8.decode(compressed);
        if (method !== 8 || typeof DecompressionStream !== "function") {
            throw new Error("Этот DOCX нельзя прочитать в браузере. Вставьте текст в поле договора.");
        }
        const reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
        const buffer = new Uint8Array(expanded);
        let length = 0;
        try {
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                if (length + value.length > expanded) throw new Error("Текст в DOCX превышает допустимый размер.");
                buffer.set(value, length);
                length += value.length;
            }
        } finally {
            await reader.cancel();
        }
        if (length !== expanded) throw new Error("Не удалось прочитать полный текст DOCX.");
        return utf8.decode(buffer);
    }

    async function readPdf(bytes) {
        const { getDocument, GlobalWorkerOptions } = await import("/assets/pdfjs/pdf.min.mjs");
        GlobalWorkerOptions.workerSrc = "/assets/pdfjs/pdf.worker.min.mjs";
        const task = getDocument({
            data: bytes,
            isEvalSupported: false,
            useSystemFonts: false,
            useWorkerFetch: false,
            disableFontFace: true,
            enableXfa: false,
            stopAtErrors: true,
        });

        try {
            const pdf = await task.promise;
            if (pdf.numPages > 30) throw new Error("В PDF больше 30 страниц. Вставьте нужные пункты договора в поле.");
            const pages = [];
            let length = 0;
            for (let index = 1; index <= pdf.numPages; index++) {
                const page = await pdf.getPage(index);
                const content = await page.getTextContent();
                const text = content.items.filter((item) => typeof item.str === "string")
                    .map((item) => item.str + (item.hasEOL ? "\n" : "")).join("").trim();
                if (!text) continue;
                length += text.length + 1;
                if (length > textLimit + 1) throw new Error("Текст PDF длиннее 5 000 знаков. Вставьте нужные пункты в поле договора.");
                pages.push(text);
            }
            if (!pages.length) throw new Error("В PDF не найден текстовый слой. Вставьте текст договора вручную.");
            return pages.join("\n");
        } catch (error) {
            if (/[\u0400-\u04ff]/u.test(error.message)) throw error;
            throw new Error("Не удалось прочитать текст PDF. Проверьте, что файл открывается и не защищён паролем.");
        } finally {
            await task.destroy();
        }
    }

    async function readAgreement(file) {
        const extension = file.name.split(".").at(-1).toLowerCase();
        if (!["txt", "docx", "pdf"].includes(extension)) throw new Error("Выберите TXT в UTF-8, DOCX или PDF с текстовым слоем.");
        if (file.size === 0) throw new Error("Файл пуст. Выберите другой файл.");
        if (file.size > fileLimit) throw new Error("Файл превышает 2 МБ.");
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (extension === "pdf") return readPdf(bytes);
        if (extension === "txt") {
            try {
                const content = utf8.decode(bytes);
                if (content.includes("\0")) throw new Error();
                return content;
            } catch {
                throw new Error("Сохраните TXT в UTF-8 или вставьте текст в поле договора.");
            }
        }
        const xml = await unpackDocument(documentEntry(bytes));
        const documentXml = new DOMParser().parseFromString(xml, "application/xml");
        const word = documentXml.documentElement.namespaceURI;
        if (documentXml.documentElement.localName !== "document" || !word || documentXml.doctype) {
            throw new Error("Текст DOCX не удалось прочитать.");
        }
        return [...documentXml.getElementsByTagNameNS(word, "p")].map((paragraph) =>
            [...paragraph.getElementsByTagNameNS(word, "t")].map((run) => run.textContent).join("")).join("\n");
    }

    function setup(tool) {
        if (tool.dataset.ready === "true") return;
        tool.dataset.ready = "true";

        const form = tool.querySelector("form");
        const fieldset = form.querySelector("fieldset");
        const output = tool.querySelector(".demo-output");
        const empty = tool.querySelector(".demo-empty");
        const error = form.querySelector(".demo-error");
        const controls = [...fieldset.querySelectorAll("[name]")];
        let pendingFile = 0;
        let invalidControl = null;
        error.id = tool.dataset.demo + "-error";

        function resetError() {
            error.hidden = true;
            if (invalidControl) {
                invalidControl.removeAttribute("aria-invalid");
                invalidControl.removeAttribute("aria-errormessage");
                invalidControl = null;
            }
        }

        function showError(message, control, focus = true) {
            resetError();
            error.textContent = message;
            error.hidden = false;
            if (control) {
                invalidControl = control;
                control.setAttribute("aria-invalid", "true");
                control.setAttribute("aria-errormessage", error.id);
                if (focus) control.focus();
            }
        }

        function clearOutput() {
            output.replaceChildren();
            empty.hidden = false;
        }

        function calculate() {
            resetError();
            const values = {};
            try {
                for (const control of controls) {
                    const value = control.value.trim();
                    const label = control.labels[0].textContent;
                    if (control.validity.badInput) throw new InputError(control.name, `«${label}» — введите число.`);
                    if (!value) throw new InputError(control.name, `Заполните поле «${label}».`);
                    if (!control.validity.valid) {
                        const precision = control.step === "1" ? "целое число" : "число с точностью до двух знаков после запятой";
                        throw new InputError(control.name, `«${label}» — укажите ${precision} от ${control.min} до ${control.max}.`);
                    }
                    values[control.name] = value;
                }
                output.replaceChildren(...handlers[tool.dataset.demo](values, tool));
                empty.hidden = true;
            } catch (exception) {
                clearOutput();
                if (!(exception instanceof InputError)) throw exception;
                showError(exception.message, form.elements.namedItem(exception.field));
            }
        }

        fieldset.disabled = false;
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            pendingFile++;
            calculate();
        });
        form.addEventListener("input", (event) => {
            if (event.target.type === "file") return;
            if (event.target.name === "agreement") pendingFile++;
            resetError();
            clearOutput();
        });
        for (const button of tool.querySelectorAll("[data-example]")) {
            button.addEventListener("click", () => {
                pendingFile++;
                const example = JSON.parse(button.dataset.example);
                for (const control of controls) control.value = example[control.name];
                calculate();
            });
        }

        const fileInput = form.querySelector('input[type="file"]');
        if (fileInput) {
            fileInput.addEventListener("change", async () => {
                const file = fileInput.files[0];
                const selection = ++pendingFile;
                fileInput.value = "";
                if (!file) return;
                resetError();
                try {
                    const content = (await readAgreement(file)).trim();
                    if (pendingFile !== selection) return;
                    if (!content) throw new Error("В файле нет текста для разбора.");
                    if (content.length > textLimit) throw new Error("Текст длиннее 5 000 знаков. Вставьте нужные пункты договора в поле.");
                    form.elements.agreement.value = content;
                    clearOutput();
                    form.elements.agreement.focus();
                } catch (exception) {
                    if (pendingFile === selection) {
                        const hint = /[Ѐ-ӿ]/u.test(exception.message)
                            ? exception.message : "Файл не удалось прочитать. Вставьте его текст в поле.";
                        showError(hint, fileInput);
                    }
                }
            });
        }
    }

    document.querySelectorAll(".demo-tool[data-demo]").forEach(setup);
})();
