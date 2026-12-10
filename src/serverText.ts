// The backend keeps stable English messages for logs and the API contract.
// The UI shows them in Russian; unknown text is shown unchanged.

const probeReasons:Readonly<Record<string,string>>={
 probe_failed:'проверка не прошла',
 probe_timeout:'истекло время проверки',
 timeout:'тайм-аут',
 xray_start_failed:'не удалось запустить Xray',
 xray_config_invalid:'некорректная конфигурация Xray',
 control_unhealthy:'нет контрольной связи',
 control_unreachable:'контрольные адреса недоступны',
 invalid_job:'некорректное задание',
 proxy_unavailable:'прокси недоступен',
 no_valid_routes:'нет доступных маршрутов',
 http_error:'ошибка HTTP',
 tls_error:'ошибка TLS',
 connection_failed:'не удалось подключиться',
 target_unreachable:'узел недоступен',
 tunnel_unreachable:'туннель не пропускает трафик',
};

/** Russian name of an agent probe reason code, or the code itself. */
export function probeReason(code:string){return probeReasons[code]??code;}

const exact:Readonly<Record<string,string>>={
 // Events
 'Probe succeeded':'проверка успешна',
 'control connectivity healthy':'контрольная связь в норме',
 'control connectivity unavailable; probing paused':'контрольная связь недоступна, проверки приостановлены',
 'probe routes updated':'маршруты проверок обновлены',
 'probe lease expired; no failure counted':'срок задания истёк, отказ не засчитан',
 'Integration settings updated':'Настройки интеграций обновлены',
 'Pool created':'Пул создан',
 'Pool settings updated':'Настройки пула обновлены',
 'Probe profile updated; pending jobs invalidated':'Профиль проверки обновлён, ожидающие задания отменены',
 'Removal prevented: final actual A record preserved':'Удаление отменено: последняя A-запись сохранена',
 'Target IP replacement requested':'Запрошена смена IP узла',
 'Target IP updated; DNS verified and probe counters reset':'IP узла обновлён, DNS подтверждён, счётчики проверок сброшены',
 'Target name updated':'Имя узла обновлено',
 'Target removed; exact A record absence verified':'Узел удалён, отсутствие A-записи подтверждено',
 'Telegram notification settings updated':'Настройки уведомлений Telegram обновлены',
 'Exact A record absence verified':'Отсутствие A-записи подтверждено',
 'Exact A record presence verified':'Наличие A-записи подтверждено',
 'Remnawave hosts enabled; final A record remains protected':'Хосты Remnawave включены, последняя A-запись остаётся защищённой',
 'Remnawave hosts disabled: all monitored nodes failed; final A record preserved':'Хосты Remnawave отключены: все узлы не прошли проверку, последняя A-запись сохранена',
 // API and provider errors
 'Authentication required':'Требуется вход',
 'Invalid credentials':'Неверное имя пользователя или пароль',
 'Too many login attempts; retry later':'Слишком много попыток входа. Повторите позже.',
 'Invalid request origin':'Запрос отклонён: неверный источник',
 'Checker not found':'Агент не найден',
 'Pool not found':'Пул не найден',
 'Target not found':'Узел не найден',
 'Integration not found':'Интеграция не найдена',
 'Invalid pool fields':'Некорректные параметры пула',
 'Pool fields cannot be null':'Параметры пула не могут быть пустыми',
 'Target IP already enrolled':'Этот IP уже добавлен в пул',
 'A pool hostname or target IP already exists':'Пул с этим DNS-именем или узел с этим IP уже существует',
 'Hostname and zone cannot change while targets are enrolled':'DNS-имя и зону нельзя менять, пока в пуле есть узлы',
 'Save profile and add targets before enabling automation':'Перед включением автоматизации сохраните профиль и добавьте узлы',
 'Save profile and add enabled targets before enabling automation':'Перед включением автоматизации сохраните профиль и включите хотя бы один узел',
 'Configure Cloudflare first':'Сначала подключите Cloudflare в настройках',
 'Configure Remnawave first':'Сначала подключите Remnawave в настройках',
 'Cloudflare zone access verified':'Доступ к зонам Cloudflare подтверждён',
 'Remnawave read access verified':'Доступ к Remnawave подтверждён',
 'Cloudflare API unavailable or request rejected':'Cloudflare недоступен или отклонил запрос',
 'Cloudflare API unavailable: connection failed or timed out':'Cloudflare недоступен: нет соединения или истекло время ожидания',
 'Cloudflare rate limit reached (HTTP 429); the operation will be retried':'Превышен лимит запросов Cloudflare (HTTP 429), операция будет повторена',
 'Cloudflare rejected the operation; verify token permissions and zone':'Cloudflare отклонил операцию. Проверьте права токена и зону.',
 'Cloudflare returned an invalid response':'Cloudflare вернул некорректный ответ',
 'Cloudflare returned an invalid zone response':'Cloudflare вернул некорректный список зон',
 'Cloudflare returned an invalid record response':'Cloudflare вернул некорректный список записей',
 'Cloudflare returned invalid pagination metadata':'Cloudflare вернул некорректные данные постраничного вывода',
 'Cloudflare response exceeds the record limit':'Ответ Cloudflare превышает лимит записей',
 'Cloudflare DNS change could not be verified; retry later':'Не удалось подтвердить изменение DNS в Cloudflare, повторите позже',
 'Cloudflare DNS replacement could not be verified; retry later':'Не удалось подтвердить замену записи в Cloudflare, повторите позже',
 'Disable Cloudflare proxy for all A/AAAA records at this exact hostname':'Отключите проксирование Cloudflare для всех A/AAAA-записей этого DNS-имени',
 'The final actual A record must be preserved':'Последнюю A-запись удалить нельзя',
 'Remnawave API unavailable or request rejected':'Remnawave недоступен или отклонил запрос',
 'Remnawave URL must be an HTTPS base URL without credentials':'URL Remnawave должен начинаться с https:// и не содержать учётных данных',
 'Remnawave host state could not be confirmed':'Не удалось подтвердить состояние хоста Remnawave',
 'Remnawave returned a host without a valid disabled state':'Remnawave вернул хост без корректного состояния',
 'Remnawave returned an invalid host response':'Remnawave вернул некорректный список хостов',
 'Remnawave returned an invalid node response':'Remnawave вернул некорректный список узлов',
 'No Remnawave hosts match the pool hostname':'В Remnawave нет хостов с DNS-именем пула',
};

const integrationNames:Readonly<Record<string,string>>={cloudflare:'Cloudflare',remnawave:'Remnawave'};

type Rule=[RegExp,(match:RegExpMatchArray)=>string];
const rules:readonly Rule[]=[
 [/^(?:Agent|Checker) (.+?): proxy settings updated$/,m=>`Агент ${m[1]}: настройки прокси обновлены`],
 [/^(?:Agent|Checker) (.+?): (.+)$/,m=>`Агент ${m[1]}: ${serverText(m[2])}`],
 [/^Probe failed: (.+)$/,m=>`проверка не прошла: ${probeReason(m[1])}`],
 [/^Probe inconclusive: (.+)$/,m=>`проверка не дала результата: ${probeReason(m[1])}`],
 [/^DNS change pending: (.+)$/,m=>`Изменение DNS ожидает подтверждения: ${serverText(m[1])}`],
 [/^DNS verification failed: (.+)$/,m=>`Не удалось проверить DNS: ${serverText(m[1])}`],
 [/^External DNS change detected; actual A record (present|absent)$/,m=>`Обнаружено внешнее изменение DNS: A-запись ${m[1]==='present'?'появилась':'удалена'}`],
 [/^DNS drift detected: (\d+) discrepancies$/,m=>`Расхождения в DNS: ${m[1]}`],
 [/^Exact hostname DNS sync complete; adopted (\d+) targets$/,m=>`Синхронизация DNS завершена, добавлено узлов: ${m[1]}`],
 [/^Integration disconnected: (\w+)$/,m=>`Интеграция отключена: ${integrationNames[m[1]]??m[1]}`],
 [/^Remnawave host update pending: (.+)$/,m=>`Обновление хоста Remnawave ожидает: ${serverText(m[1])}`],
 [/^Pool removed: (.+); Cloudflare DNS records retained$/,m=>`Пул удалён: ${m[1]}. Записи в Cloudflare сохранены`],
 [/^Target removed: (.+); Cloudflare DNS records retained$/,m=>`Узел удалён: ${m[1]}. Записи в Cloudflare сохранены`],
 [/^Telegram: (.+)$/,m=>`Telegram: ${serverText(m[1])}`],
 [/^Cloudflare rejected the API token \(HTTP (\d+)(?:, code (\d+))?\); .+$/,m=>`Cloudflare отклонил API-токен (HTTP ${m[1]}${m[2]?`, код ${m[2]}`:''}). Проверьте права Zone:Read и DNS:Edit для этой зоны.`],
 [/^Cloudflare API temporarily unavailable \(HTTP (\d+)\)$/,m=>`Cloudflare временно недоступен (HTTP ${m[1]})`],
 [/^Cloudflare rejected the request \(HTTP (\d+)(?:, code (\d+))?\)$/,m=>`Cloudflare отклонил запрос (HTTP ${m[1]}${m[2]?`, код ${m[2]}`:''})`],
 // Backend appends Russian guidance to an English provider error.
 [/^(.+?)\. ([А-ЯЁ].*)$/,m=>`${serverText(m[1])}. ${m[2]}`],
];

/** Russian text for a backend event or error message. */
export function serverText(message:string):string{
 const known=exact[message];
 if(known)return known;
 for(const [pattern,render] of rules){
  const match=message.match(pattern);
  if(match)return render(match);
 }
 return message;
}
