# Tempo do Playwright

> As medições das seções "Tempo na CI" e "Como medir cada servidor" são de quando as telas eram testadas no servidor de desenvolvimento do Expo (8081), com dois workers. Hoje elas rodam na versão compilada.

## Versão compilada e servidor de desenvolvimento

O servidor de desenvolvimento do Expo acumula memória a cada teste e, na CI, chegou a cair no teste 148 de 157. Suíte completa no Chromium, na mesma máquina (4 CPUs, 15 GB), com dois workers, uma execução de cada no commit [6960d6a](https://github.com/YuitiOnoue/game-server/tree/6960d6a):

| Telas testadas em | Duração | Pico de memória do servidor das telas | Passaram / pulados |
| --- | ---: | ---: | ---: |
| Servidor de desenvolvimento | 13,4 min | 6,7 GB | 158 / 2 |
| Versão compilada | 7,2 min | 0,8 GB | 158 / 2 |

## Quantos testes por vez

Na CI, cada job roda quatro testes por vez no Chrome e três no Safari (`workers` no [playwright.config.ts](../playwright.config.ts)). Suíte completa de 177 testes em máquinas do GitHub (4 CPUs), em 24/12/2026, com a duração do job inteiro:

| Workers | Chrome | CPU no Chrome | Safari | CPU no Safari |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 10,5 min | 23% | 10,5 min | 70% |
| 3 | 7,5 min | 31% | 7,3 min | 79% |
| 4 | 6,4 min | 40% | 8,4 min | 74% |

Com o relógio adiantado nos testes do Adivinhe a frase e do Meu top 5, duas repetições deram 5,7 e 6,2 min no Chrome com quatro workers, e 7,7 e 8,8 min no Safari com três. Dividir em duas máquinas daria cerca de 4 min no Chrome e 5,7 min no Safari.

Um teste que espera um cronômetro do jogo adianta o relógio da página com `page.clock`, em vez de esperar de verdade.

## Tempo na CI

No log de cada job, usar os horários de três linhas da etapa `npm run test:e2e -- --project=chromium`:

1. `##[group]Run npm run test:e2e` marca o início do comando.
2. `Running … tests using … workers` separa a preparação da execução.
3. `… passed` marca o resumo final.

| Job do GitHub Actions | Preparação | Testes e encerramento | Total da etapa | Passaram / pulados |
| --- | ---: | ---: | ---: | ---: |
| [#145](https://github.com/YuitiOnoue/game-server/actions/runs/49172460404/job/151266236760) | 66,8 s | 446,3 s | 513,1 s | 114 / 2 |
| [#147](https://github.com/YuitiOnoue/game-server/actions/runs/49169120103/job/151255549415) | 51,4 s | 397,9 s | 449,3 s | 114 / 2 |
| [#148](https://github.com/YuitiOnoue/game-server/actions/runs/49174729890/job/151273525614) | 46,7 s | 395,1 s | 441,9 s | 115 / 2 |

São tempos de relógio com os dois workers em paralelo. A preparação inclui a inicialização do Playwright, a descoberta dos testes e a subida dos servidores. A instalação de dependências e do navegador fica fora da etapa. Os logs normais da CI não separam os servidores.

## Como medir cada servidor

Na raiz do projeto, após [preparar o ambiente](../README.md), deixe livres as portas 8082 e 8787. Rode no Bash:

```bash
CI=true DEBUG=pw:webserver npm run test:e2e -- --project=chromium e2e/inicio.spec.ts
```

O filtro encurta a suíte e mantém a inicialização dos servidores de [playwright.config.ts](../playwright.config.ts). Para cada comando, subtraia o horário de `Starting WebServer process` do horário de `WebServer available` seguinte. O Playwright aguarda cada URL em sequência. A medida inclui a espera entre consultas de disponibilidade. Para medir também a suíte completa, remova o filtro `e2e/inicio.spec.ts`.

Medições locais no commit [c742aea](https://github.com/YuitiOnoue/game-server/tree/c742aeaf038e1eaf6382fd3061544808ce6cbf24) em Linux, com cota de duas CPUs, Node 24.22.3 e Playwright 1.63.0. Três execuções seguidas em uma cópia nova, sem limpar caches entre elas. Cada uma inicia os processos do zero. A máquina era compartilhada e a primeira subida do Expo coincidiu com a instalação do navegador. Os valores locais ilustram o efeito dos caches e da carga da máquina. Para estimar o tempo do PR, use a tabela da CI.

| Execução | Expo dev (8081) | Export e servidor (8082) | Wrangler (8787) | Soma |
| --- | ---: | ---: | ---: | ---: |
| Primeira | 45,6 s | 68,3 s | 2,4 s | 116,3 s |
| Segunda | 5,7 s | 5,0 s | 3,1 s | 13,8 s |
| Terceira | 4,4 s | 6,1 s | 1,9 s | 12,4 s |

## Critério para mudar a CI

- Em execuções filtradas como a da tela inicial, bastam o export e o Wrangler. O servidor da 8082 atende só [os testes offline](../e2e/offline.spec.ts). Um modo sob demanda faz mais sentido nesses recortes.
- Para acelerar a suíte completa, vale testar em separado uma divisão equilibrada pela duração dos testes. Separar só os quatro casos offline deixaria quase todo o trabalho no primeiro job.
- Compare a mesma revisão e a mesma cobertura em várias execuções com cache equivalente. Conte fila, instalação, subida e testes até o último check terminar. Só adote a divisão se o tempo do PR não aumentar, inclusive nas execuções mais lentas. Observe também as repetições e os minutos de runner consumidos.


## Cobertura da sala por navegador

Os fluxos de host, convidado e Impostor online rodam no Chromium e no WebKit com o Worker local. Os testes de protocolo da sala rodam uma vez no job do Chromium. O caso automatizado da área de transferência usa as permissões do Chromium. No Safari do iPhone, abra uma sala, toque no link e cole em outro campo para confirmar o convite e o aviso de cópia. A persistência no Safari real é acompanhada na [#117](https://github.com/YuitiOnoue/game-server/issues/117).

Os dois navegadores geram o export e iniciam o Worker.
