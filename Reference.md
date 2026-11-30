# PetMood — Arquivo de Referência de Alterações (26/11/2026 – 27/11/2026)

Este documento registra exclusivamente as alterações realizadas neste projeto desde ontem (**26/11/2026**) até hoje (**27/11/2026**), descrevendo para cada entrega **o motivo** da mudança, **como foi feito** tecnicamente e **os arquivos envolvidos** nas versões **Web**, **Mobile Android (Capacitor)** e **Expo (`expo-app/`)**.

---

## 1. Plugin Nativo Android para Alarmes em Tela Cheia

### Motivo
Notificações comuns do WebView/Capacitor não acordam o celular de forma confiável quando a tela está bloqueada ou o aplicativo está fechado, nem garantem toque contínuo no canal de alarme do Android.

### Como foi feito
- Criado o plugin Capacitor local `petmood-alarm` em Java para Android (`plugins/petmood-alarm/`), integrado via `src/services/nativeAlarm.ts` e `src/services/nativeNotifications.ts`.
- Usado `AlarmManager.setAlarmClock` (`PetMoodAlarmReceiver.java`) para agendamento exato resistente ao modo Doze.
- Criado `PetMoodAlarmService.java` (`ForegroundService` do tipo `mediaPlayback`) que reproduz o toque no stream `USAGE_ALARM`, ativa vibração e publica notificação de prioridade máxima com `FullScreenIntent` e ações **Soneca (+5 min)** e **Desligar**.
- Criada a Activity `PetMoodAlarmWakeActivity.java` (com `showWhenLocked`, `turnScreenOn` e `WakeLock`) para acender a tela e abrir o app sobre a tela de bloqueio.
- Criados `PetMoodAlarmStorage.java` e `PetMoodBootReceiver.java` para persistir alarmes/sonecas e reagendá-los após reinicialização, atualização do app ou alteração de data/fuso.

### Arquivos envolvidos
- `plugins/petmood-alarm/package.json`, `index.js`, `index.d.ts`
- `plugins/petmood-alarm/android/build.gradle`, `AndroidManifest.xml`
- `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/PetMoodAlarmPlugin.java`
- `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/PetMoodAlarmReceiver.java`
- `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/PetMoodAlarmService.java`
- `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/PetMoodAlarmWakeActivity.java`
- `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/PetMoodAlarmStorage.java`
- `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/PetMoodBootReceiver.java`
- `src/services/nativeAlarm.ts`, `src/services/nativeNotifications.ts`

---

## 2. Tela Inicial de Carregamento (Splash) e Modal Global de Espera do Servidor

### Motivo
Ao abrir o aplicativo, aparecia apenas uma mensagem simples em texto (`"Carregando PetMood"`). Além disso, operações que dependem de resposta do servidor (ler, criar, editar, deletar ou autenticar) não bloqueavam a interface com um feedback visual padronizado enquanto aguardavam o backend.

### Como foi feito
- Criado o componente `LoadingOverlay.tsx` contendo:
  - **`AppSplashScreen`**: tela de abertura estilizada com gradiente creme do PetMood, anéis pulsantes, ícone SVG da pata de cachorro girando dentro do círculo laranja (`#D96B08`), título **PetMood** e pontos animados.
  - **`ServerLoadingModal`**: overlay preto semitransparente (`rgba(0, 0, 0, 0.55)`) ocupando toda a tela com o SVG da pata girando centralizado enquanto houver qualquer requisição ativa.
- Adicionado controle global de requisições pendentes (`pendingRequestCount`, `getPendingRequestCount`, `subscribePendingRequests`) na camada de API (`api.ts`), incrementado no início e decrementado em bloco `finally` de toda chamada ao servidor.
- Incluída a opção `silent?: boolean` nas requisições para evitar que disparos automáticos em segundo plano (como `dispatchEventNotifications`) bloqueiem a tela do usuário.
- Conectado no componente raiz (`App.tsx`) tanto no **Web/Capacitor** quanto no **Expo**.

### Arquivos envolvidos
- Web / Capacitor Android: `src/components/LoadingOverlay.tsx`, `src/services/api.ts`, `src/App.tsx`
- Expo: `expo-app/src/components/LoadingOverlay.tsx`, `expo-app/src/services/api.ts`, `expo-app/App.tsx`

---

## 3. Ícone de Notificação em Formato de Pata nas Cores do App

### Motivo
As notificações exibidas pelo dispositivo precisavam identificar visualmente o PetMood com uma pata de cachorro nas cores principais do aplicativo (`#D96B08`), em vez de ícones genéricos do sistema.

### Como foi feito
- **Web / PWA:** gerados os arquivos `public/notification-icon.png` (pata nas cores laranja/branca do app) e `public/notification-badge.png` (silhueta monocromática 96x96) e vinculados no Service Worker (`public/sw.js`) e em `src/services/eventNotifications.ts`.
- **Android (Capacitor):** criados o vetor monocromático `ic_stat_petmood_paw.xml` (usado na barra de status do Android com tint `#D96B08`) e o ícone grande colorido `ic_petmood_paw_large.png`, referenciados em `src/services/nativeNotifications.ts` e `PetMoodAlarmService.java`.
- **Expo:** copiado o ícone monocromático em `expo-app/assets/notification-icon.png` e configurado no plugin `expo-notifications` em `expo-app/app.json` junto com `"color": "#D96B08"`.

### Arquivos envolvidos
- Web / PWA: `public/notification-icon.png`, `public/notification-badge.png`, `public/sw.js`, `src/services/eventNotifications.ts`
- Capacitor Android: `plugins/petmood-alarm/android/src/main/res/drawable/ic_stat_petmood_paw.xml`, `plugins/petmood-alarm/android/src/main/res/drawable-nodpi/ic_petmood_paw_large.png`, `src/services/nativeNotifications.ts`, `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/PetMoodAlarmService.java`
- Expo: `expo-app/assets/notification-icon.png`, `expo-app/app.json`

---

## 4. Correção da Função Soneca (+5 min) e Retorno ao Horário Padrão ao Desligar

### Motivo
A função soneca do alarme não estava funcionando corretamente. O comportamento esperado é o de um despertador padrão: cada clique em **Soneca** deve somar +5 minutos ao horário original/agendado (ex.: `08:00 → 08:05 → 08:10`), e ao clicar em **Desligar**, a soneca deve ser encerrada fazendo o alarme voltar ao horário padrão cadastrado.

### Como foi feito
- Criada a função `computeSnoozeTriggerAtMs`, que calcula o próximo disparo somando exatamente 5 minutos a partir do horário agendado da ocorrência (alinhado ao minuto original, avançando em passos de 5 minutos se necessário para permanecer no futuro).
- Mantido estado reativo `snoozedAlarms: Record<string, number>` no `AppContext`, sincronizado com o plugin nativo no Android (`getNativeSnoozedAlarms`) e com timers/notificações no Web e no Expo.
- Atualizada a interface de alarmes (tela de alarme tocando, lista de eventos, modal de eventos do dia no calendário e central "Meus Alarmes") para mostrar o horário efetivo da soneca acompanhado do selo `Soneca • padrão HH:MM`.
- Ao clicar em **Desligar**, o estado e o agendamento de soneca são removidos sem alterar `ev.horario` no banco, fazendo o alarme voltar automaticamente ao horário padrão original na próxima ocorrência.
- No plugin Android (`PetMoodAlarmService.java` e `PetMoodAlarmStorage.java`), o botão nativo de soneca na notificação também aplica o mesmo cálculo (+5 min a partir do disparo agendado) e preserva `originalHorario` e `isSnooze`.

### Arquivos envolvidos
- Web / Capacitor Android: `src/services/eventNotifications.ts`, `src/services/nativeNotifications.ts`, `src/services/nativeAlarm.ts`, `src/context/AppContext.tsx`, `src/App.tsx`, `src/screens/EventsScreen.tsx`, `plugins/petmood-alarm/android/src/main/java/com/petmood/alarm/*`
- Expo: `expo-app/src/services/eventNotifications.ts`, `expo-app/src/context/AppContext.tsx`, `expo-app/App.tsx`, `expo-app/src/screens/EventsScreen.tsx`

---

## 5. Padronização de Datas (`dd/mm/aaaa`) e Calendário Nativo do Dispositivo

### Motivo
O aplicativo utilizava o formato com hífen (`dd-mm-aaaa`) e digitação manual em vários campos de data. Era necessário padronizar todas as datas para `dd/mm/aaaa` e abrir o calendário nativo do dispositivo ao selecionar datas.

### Como foi feito
- Atualizados `src/utils/date.ts` e `expo-app/src/utils/date.ts` para formatar, mascarar e validar datas no formato `dd/mm/aaaa`, mantendo compatibilidade interna com ISO (`aaaa-mm-dd`) na comunicação com a API.
- Criado `src/components/DatePickerField.tsx` (Web/Capacitor) combinando exibição `dd/mm/aaaa` com `<input type="date">` nativo (suportando temas laranja e verde-água, restrição de datas futuras e botão de limpar para campos opcionais).
- Criado `expo-app/src/components/DatePickerField.tsx` usando `@react-native-community/datetimepicker` (`display="calendar"` no Android, modal com calendário `inline` em `pt-BR` no iOS e fallback com máscara no Expo Web).
- Substituídos todos os campos de data nas 6 telas de formulário (`HomeScreen`, `AddAnimalScreen`, `RegisterScreen`, `SettingsScreen`, `VaccinesScreen` e `EventsScreen`) e nos geradores de PDF (`animalPdf.ts` / `animalPdfHtml.ts`).
- Atualizada a asserção de data formatada no teste unitário `expo-app/src/mocks/mockBackend.test.ts` (`15-04-2023` → `15/04/2023`).

### Arquivos envolvidos
- Web / Capacitor Android: `src/utils/date.ts`, `src/components/DatePickerField.tsx`, `src/utils/animalPdf.ts`, `src/screens/HomeScreen.tsx`, `src/screens/AddAnimalScreen.tsx`, `src/screens/RegisterScreen.tsx`, `src/screens/SettingsScreen.tsx`, `src/screens/VaccinesScreen.tsx`, `src/screens/EventsScreen.tsx`
- Expo: `expo-app/src/utils/date.ts`, `expo-app/src/components/DatePickerField.tsx`, `expo-app/src/utils/animalPdfHtml.ts`, `expo-app/src/mocks/mockBackend.test.ts`, e todas as 6 telas em `expo-app/src/screens/`

---

## 6. Carrossel Horizontal com Swipe e Seletores Personalizados

### Motivo
No mobile, o carrossel de ofertas da Home precisava responder ao gesto natural de deslizar para os lados, e os campos de seleção precisavam manter a identidade visual do PetMood em vez de dropdowns nativos desalinhados.

### Como foi feito
- Implementado controle de gestos horizontais (`onPointerDown` / `onPointerMove` / `onPointerUp` com deslocamento em tempo real e proteção contra clique acidental no link durante o arraste) em `src/screens/HomeScreen.tsx`, mantendo paridade com o `ScrollView horizontal pagingEnabled` do Expo.
- Criado `src/components/SelectModalField.tsx` e refinado `src/components/SpeciesDropdown.tsx` para abrir modais de seleção padronizados no tema PetMood (laranja e verde-água no cadastro), espelhando os modais customizados já presentes no Expo.

### Arquivos envolvidos
- `src/screens/HomeScreen.tsx`, `src/components/SelectModalField.tsx`, `src/components/SpeciesDropdown.tsx`
- Telas consumidoras: `AddAnimalScreen.tsx`, `RegisterScreen.tsx`, `SettingsScreen.tsx`, `VaccinesScreen.tsx`, `EventsScreen.tsx`

---

## 7. Fechar Modal de Animal na Home Sem Confirmação Quando Não Há Alterações

### Motivo
Ao abrir os dados/edição de um animal na Home e clicar fora do pop-up sem ter alterado nenhum campo, o aplicativo exibia desnecessariamente um modal pedindo confirmação para sair.

### Como foi feito
- Armazenado um snapshot dos valores iniciais (`initialEditValues`) ao abrir a edição do animal.
- Calculada a flag `hasEditChanges` comparando todos os campos editáveis (`nome`, `especie`, `genero`, `raca`, `nascimento`, `racao`, `observacao`, `foto`) com `initialEditValues`.
- Na função `handleRequestCloseEdit`, quando `hasEditChanges` é `false`, o modal fecha imediatamente; a confirmação de descarte só aparece quando existe ao menos uma modificação não salva.
- Garantido também que o modal de visualização (`detailsVisible`) fecha diretamente ao clicar fora ou em Cancelar sem pedir confirmação.

### Arquivos envolvidos
- Web / Capacitor Android: `src/screens/HomeScreen.tsx`
- Expo: `expo-app/src/screens/HomeScreen.tsx`

---

## 8. Voltar para a Home ao Clicar Novamente na Aba Ativa ou em Configurações

### Motivo
Quando o usuário já estava em uma das 4 abas da barra inferior (`Eventos`, `Vacinas`, `Dicas`, `Adicionar`) ou na tela de `Configurações` e clicava novamente no mesmo ícone, nada acontecia; o esperado era voltar para a tela inicial (`HomeScreen`).

### Como foi feito
- Ajustado o manipulador de navegação em `src/App.tsx` e `expo-app/App.tsx` para verificar se a aba/tela acionada já é a atual (`activeTab === target`). Quando verdadeiro, o estado de navegação retorna automaticamente para `'Home'`.

### Arquivos envolvidos
- Web / Capacitor Android: `src/App.tsx`
- Expo: `expo-app/App.tsx`

---

## 9. Modal de Confirmação para Exclusão de Eventos (e Auditoria das Demais Exclusões)

### Motivo
Ao clicar em **Excluir** dentro de um evento ou alarme na versão Web/Capacitor, o item era apagado imediatamente sem confirmação (e no Expo usava `Alert.alert` nativo, fora do padrão visual dos demais modais e sem suporte no Expo Web). Também foi solicitada a verificação de todas as demais exclusões do app.

### Como foi feito
- **Web / Capacitor Android (`src/screens/EventsScreen.tsx`):** adicionado o estado `deleteConfirmVisible`, alterado o botão **Excluir** do formulário de evento/alarme para abrir o modal de confirmação (exibindo o tipo e título do registro e aviso de ação irreversível) e adicionada tratativa de erro com `noticeModal`.
- **Expo (`expo-app/src/screens/EventsScreen.tsx`):** substituído o `Alert.alert` em `handleDeleteEvent` pelo modal estilizado PetMood (`deleteConfirmVisible` + `handleConfirmDeleteEvent`), consistente com o modal de exclusão em lote.
- **Auditoria das demais exclusões (confirmadas com modal nas duas bases):**
  - Excluir animal (`HomeScreen`).
  - Excluir vacina (`VaccinesScreen`).
  - Excluir eventos em lote (`EventsScreen`).
  - Sair da conta e excluir conta (`SettingsScreen`).

### Arquivos envolvidos
- Web / Capacitor Android: `src/screens/EventsScreen.tsx`
- Expo: `expo-app/src/screens/EventsScreen.tsx`

---

## 10. Opções de PDF no Mobile: "Gerar PDF" e "Compartilhar PDF"

### Motivo
No mobile, o botão de PDF abria diretamente o menu de compartilhamento sem dar a opção de apenas gerar/salvar o PDF imediatamente. Foi solicitado que, no mobile, o clique exiba duas opções: **Gerar PDF** (gera imediatamente o arquivo) e **Compartilhar PDF** (abre o compartilhamento padrão do Android para enviar por WhatsApp e outros apps).

### Como foi feito
- **Web / Capacitor Android (`src/utils/animalPdf.ts`, `src/screens/HomeScreen.tsx`):**
  - Adicionada a detecção `isMobilePdfFlow()` (verdadeira em `IS_NATIVE` e navegadores mobile). No desktop Web, o clique continua baixando o PDF diretamente.
  - Criada `generateAndSaveAnimalPdf`: no Android Capacitor, grava o arquivo PDF imediatamente no dispositivo em `Directory.Documents` (`PetMood/<arquivo>.pdf`), com fallback automático para `Directory.External` e `Directory.Data`; na Web, chama `doc.save(filename)`.
  - Criada `shareAnimalPdf`: no Android Capacitor, grava em `Directory.Cache` e aciona `Share.share` (`@capacitor/share`) com `files: [saved.uri]`, abrindo o compartilhamento nativo de arquivos do Android (WhatsApp, Gmail, Drive etc.); em navegadores mobile compatíveis, utiliza `navigator.share({ files: [file] })`.
  - Criado o modal **"Ficha em PDF"** em `src/screens/HomeScreen.tsx` com os dois cartões de ação (**Gerar PDF** e **Compartilhar PDF**) e botão **Cancelar**.
- **Expo (`expo-app/src/utils/animalPdf.ts`, `expo-app/src/screens/HomeScreen.tsx`):**
  - Separada a lógica em `generateAnimalPdf` (chama `Print.printToFileAsync` gerando o PDF imediatamente) e `shareAnimalPdf` (gera via `Print.printToFileAsync` e abre o menu nativo via `Sharing.shareAsync` com `mimeType: 'application/pdf'`).
  - Adicionado o mesmo modal **"Ficha em PDF"** em `expo-app/src/screens/HomeScreen.tsx` para plataformas mobile (`Platform.OS !== 'web'`).

### Arquivos envolvidos
- Web / Capacitor Android: `src/utils/animalPdf.ts`, `src/screens/HomeScreen.tsx`
- Expo: `expo-app/src/utils/animalPdf.ts`, `expo-app/src/screens/HomeScreen.tsx`

---

## Resumo de Paridade Entre Plataformas

| Alteração | Web | Capacitor Android (`src/` + `plugins/`) | Expo (`expo-app/`) |
|---|---|---|---|
| Plugin nativo de alarme em tela cheia | — | Sim | via `expo-notifications` |
| Splash animada + modal preto com pata girando em requisições | Sim | Sim | Sim |
| Ícone de notificação (pata nas cores do app) | Sim | Sim | Sim |
| Soneca (+5 min) + volta ao horário padrão ao desligar | Sim | Sim | Sim |
| Datas `dd/mm/aaaa` + calendário nativo | Sim | Sim | Sim |
| Carrossel horizontal arrastável + seletores PetMood | Sim | Sim | Sim |
| Fechar modal da Home sem confirmação quando sem alterações | Sim | Sim | Sim |
| Clicar novamente na aba ativa / Configurações volta à Home | Sim | Sim | Sim |
| Modal de confirmação na exclusão individual de eventos/alarmes | Sim | Sim | Sim |
| Modal de PDF no mobile (**Gerar PDF** / **Compartilhar PDF**) | Sim (mobile web) / Download direto (desktop) | Sim (`Filesystem` + `Share`) | Sim (`expo-print` + `expo-sharing`) |
