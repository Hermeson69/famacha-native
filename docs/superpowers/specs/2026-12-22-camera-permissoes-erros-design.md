# Câmera, permissões e páginas de erro — design

**Por quê:** primeira etapa da migração do fluxo de diagnóstico do PWA. O
Perfil completo fica para depois: depende de login, sync e notificações.

## O que entra

1. **Câmera** (`/camera`), em tela cheia: moldura, fechar, flash e captura,
   como na `CameraPage` do PWA.
2. **Permissão:** `PermissionPage` do SDK ("Permitir" / "Abrir ajustes"),
   sempre com o botão de fechar visível. A galeria usa o seletor do sistema e
   não pede permissão.
3. **Prévia** (`/result`): fotos da câmera ou da galeria, com "Refazer" e
   "Usar foto". "Usar foto" só avisa que a análise ainda está sendo migrada.
4. **404 e erro de tela:** `NotFoundPage` e `ErrorPage` do SDK.

## O que não entra

- Análise por IA e medidor de luz (próxima etapa, sobre a foto já tirada).
- Manutenção e atualização obrigatória: sem API que as acione.
- Salvar no histórico; Perfil.

## Abordagens

- **A, escolhida:** `CameraView` do `expo-camera` no app; permissão e telas do SDK.
  Não espera uma versão nova do SDK.
- **B, descartada por ora:** captura no `CameraPreview` do SDK. O componente não
  tem captura hoje; o usuário vai abrir uma issue lá. Quando existir, só
  `CameraScreen` muda.

## Decisões do construtor

- As fotos passam entre telas em memória, como o `photoHandoff` do PWA.
- Sem microfone: o app não grava áudio.
- Testes com `jest-expo` e o preset do SDK; o projeto ainda não tinha testes.
