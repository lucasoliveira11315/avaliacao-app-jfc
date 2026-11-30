# Validações da refatoração

Critérios para os testes automatizados dos componentes e das operações do Banco de Questões. Implementar e executar os testes quando o usuário solicitar. As validações funcionais manuais relatadas na conversa não representam execução automatizada destes cenários.

Situação da automação: execução dos 229 cenários abaixo pendente de registro. As etapas de responsividade 1 a 7 foram aplicadas e o usuário autorizou prosseguir após validações manuais. Gerenciamento de acessos ficou por último. Resultados e relatório compartilhado estão em revisão: a primeira correção funcional foi relatada como funcionando; a adaptação das tabelas móveis foi relatada como funcionando. A entrada Mantine e o QR opcional no modal foram aplicados, com funcionamento informado pelo usuário. A padronização dos botões principais do Dashboard está proposta, ainda pendente de aplicação. Lint e compilação do CSS em memória não equivalem a testes de comportamento.

## ModalCompartilhar

| ID | Comportamento esperado |
| --- | --- |
| C01 | Ao abrir, preencher os campos com as configurações já salvas da avaliação. |
| C02 | Cancelar sem gravar; ao reabrir, apresentar os valores anteriores. |
| C03 | Após salvar com sucesso, fechar; ao reabrir, apresentar os novos valores e manter os dados do pai atualizados. |
| C04 | Configurações e rascunhos de uma avaliação não devem afetar outra avaliação. |
| C05 | Copiar o link correspondente à origem da página e ao ID da avaliação; mostrar feedback de sucesso ou orientação para cópia manual quando o clipboard falhar. |
| C06 | Exigir valores numéricos inteiros: tempo limite entre 0 e 300, com zero representando ausência de cronômetro, e limite de alertas entre 1 e 20. Impedir gravação de campos vazios ou inválidos. |
| C07 | Se a gravação for rejeitada, manter o modal aberto, preservar o rascunho e apresentar erro. |
| C08 | Durante a gravação, bloquear edição, cancelamento, fechamento por Escape ou botão e envios repetidos. Clicar fora não fecha o modal. |
| C09 | Digitar ou alterar configurações locais sem renderizar novamente BancoQuestoes. Separar atualizações locais das renderizações de abertura, fechamento e sucesso da gravação. |

## ModalImportarBanco

| ID | Comportamento esperado |
| --- | --- |
| I01 | Consultar questões do professor autenticado, excluindo os documentos diretamente vinculados à avaliação de destino. Mostrar carregamento e tratar falha da consulta. |
| I02 | Aplicar busca no enunciado e filtros de todas, avulsas e avaliação de origem; preservar seleções ao trocar os filtros, incluindo itens temporariamente ocultos. |
| I03 | Identificar como já adicionada uma questão com ID de origem correspondente ou enunciado igual após trim; impedir sua seleção. |
| I04 | Clicar no cartão ou no checkbox alterna a seleção uma única vez; o checkbox também funciona pelo teclado e o contador acompanha a seleção. |
| I05 | Fechar a importação por Cancelar, X ou Escape quando permitido, sem copiar; ao reabrir, limpar busca e seleção e restaurar o filtro de todas. O usuário decidiu manter Cancelar. |
| I06 | Copiar somente as selecionadas, incluindo múltiplas e discursivas; fechar após sucesso e atualizar imediatamente a lista do destino. Preservar originais, criar documentos independentes e registrar questaoOrigemId. |
| I07 | Se o lote for rejeitado, manter o modal aberto e a seleção preservada, mostrar erro e não persistir parte das cópias. |
| I08 | Durante a cópia, bloquear busca, filtros, seleção, Cancelar e novos envios. X e Escape não permitem fechamento, e o handler de fechamento mantém sua guarda. No código atual, withCloseButton depende de !importando, ocultando o X durante a operação. |
| I09 | Fechar durante a consulta e abrir outra avaliação não deve misturar os resultados das consultas nem atualizar a instância desmontada. |
| I10 | Digitar na busca e alterar filtros sem renderizar novamente BancoQuestoes. |

## ModalEnviarParaAvaliacao

| ID | Comportamento esperado |
| --- | --- |
| E01 | Excluir a avaliação atual dos destinos e selecionar inicialmente o primeiro destino disponível. |
| E02 | Impedir abertura sem questões selecionadas; avisar quando não houver avaliação de destino disponível. |
| E03 | Cancelar sem gravar e preservar as questões selecionadas na página. |
| E04 | Ao reabrir, selecionar novamente o destino inicial e limpar mensagens de erro anteriores. |
| E05 | Copiar somente as questões selecionadas, incluindo múltiplas e discursivas; preservar os documentos originais, criar cópias independentes e registrar questaoOrigemId. |
| E06 | Após sucesso, fechar o modal, limpar a seleção e permitir conferir as cópias na avaliação de destino. |
| E07 | Se o lote for rejeitado, preservar destino e seleção, manter o modal aberto, apresentar erro e não persistir parte das cópias. |
| E08 | Durante a cópia, bloquear alteração do destino, fechamento, cancelamento e envios repetidos. |
| E09 | Alterar o destino sem renderizar novamente BancoQuestoes. |
| E10 | A função compartilhada de cópia deve manter o comportamento de ModalImportarBanco; cobrir novamente o sucesso e a rejeição do lote de importação. |

## FormularioQuestao

O usuário informou funcionamento adequado após aplicar o reaproveitamento do formulário na criação e na edição em BancoQuestoes. A automação dos cenários abaixo continua pendente.

| ID | Comportamento esperado |
| --- | --- |
| F01 | Criar uma questão de múltipla escolha com os campos preenchidos, professor correto e origem manual_banco; gravar apenas um documento e atualizar a lista quando a questão pertencer ao filtro atual. |
| F02 | Criar uma discursiva com espelhoResposta e com opcoes e respostaCorreta nulos. |
| F03 | Permitir escolher uma avaliação ou criar como avulsa; respeitar o filtro atual ao decidir se a nova questão aparece imediatamente na lista. |
| F04 | Editar apenas o documento escolhido e seus campos de conteúdo; preservar ID, dataCriacao, professorId, avaliacaoId, avaliacaoNome, origem, questaoOrigemId e demais metadados existentes. |
| F05 | Cancelar criação ou edição sem gravar; reabrir um formulário novo sem rascunho anterior e reabrir a edição com os dados persistidos. Alternar entre questões sem misturar rascunhos. |
| F06 | Impedir enunciado HTML vazio, alternativas vazias e resposta correta ausente ou inválida; aceitar conteúdo significativo em imagens, tabelas e fórmulas conforme a validação compartilhada. |
| F07 | Adicionar e remover alternativas respeitando os limites de 2 a 26; ao remover uma alternativa anterior à correta, reindexar as letras preservando a correspondência da resposta correta. |
| F08 | Abrir conteúdo antigo no SunEditor e preservar textos, fórmulas, imagens e tabelas após salvar e recarregar. Conferir também a exibição na prova e no relatório. |
| F09 | Editar alternativa no modal do SunEditor: Cancelar descarta a edição do modal e Concluir aplica o conteúdo; o formulário principal não deve salvar enquanto esse modal estiver aberto. |
| F10 | Salvar o enunciado mais recente mesmo antes dos 300 ms de sincronização; digitar no enunciado e nos demais campos em BancoQuestoes sem renderizar novamente a página pai. |
| F11 | Durante o salvamento, bloquear controles internos, cancelamento e envios repetidos; se a gravação for rejeitada, preservar o rascunho, apresentar erro e permitir nova tentativa. |
| F12 | Preservar os usos existentes no Dashboard: inserção manual, revisão da IA, onChange, remoção da revisão após sucesso, limpeza do formulário manual e exigência de avaliação quando configurada. |

## CardQuestao

O usuário informou funcionamento adequado após extrair a apresentação das questões para CardQuestao. A automação dos cenários abaixo continua pendente.

| ID | Comportamento esperado |
| --- | --- |
| Q01 | Exibir o número conforme a posição na lista filtrada e o tipo da questão; questões antigas sem tipo devem aparecer como múltipla escolha. |
| Q02 | Preservar a exibição do enunciado com textos, fórmulas, imagens e tabelas. |
| Q03 | Exibir alternativas em ordem alfabética e destacar somente a alternativa identificada por respostaCorreta; um gabarito ausente não deve destacar A automaticamente. |
| Q04 | Em discursivas, exibir o espelho de resposta ou a mensagem de ausência de critérios, sem mostrar alternativas. |
| Q05 | Selecionar e desmarcar pelo checkbox e por seu rótulo, incluindo uso do teclado; atualizar destaque, contador e ações em lote para o ID correto. |
| Q06 | Selecionar um cartão ou alterar estado não relacionado da página deve permitir que os demais cartões com propriedades iguais evitem renderização via memo. Mudanças no conteúdo ou no número exibido devem atualizar o cartão correspondente. |
| Q07 | Editar abre o formulário com a questão correta; cancelar restaura o cartão sem gravar e salvar atualiza sua apresentação, preservando as demais questões. |
| Q08 | Cancelar a confirmação de exclusão preserva questão e seleção; uma exclusão rejeitada mantém o cartão e apresenta erro, permitindo nova tentativa. |
| Q09 | Confirmar uma exclusão bem-sucedida remove o documento, o cartão e seu ID da seleção. Excluir a última selecionada oculta as ações em lote. Exclusões individuais concorrentes devem preservar as demais atualizações da lista. |
| Q10 | Enquanto a exclusão individual estiver pendente, bloquear seleção, edição e repetição da exclusão naquele cartão, sem bloquear os demais cartões. |

## Contexto da rota protegida

| ID | Comportamento esperado |
| --- | --- |
| A01 | BancoQuestoes recebe usuario via useOutletContext, utiliza seu UID e não registra um segundo observador onAuthStateChanged nem mantém uma cópia do usuário em estado local. |
| A02 | Abrir /banco diretamente com um professor autorizado carrega suas avaliações; mudar o UID fornecido pelo contexto inicia o carregamento das avaliações desse UID. |
| A03 | Usuário sem sessão ou sem autorização continua sendo redirecionado pela RotaProtegida. Logout e navegação para Dashboard e resultados continuam funcionando. A verificação de acesso pertence à rota protegida. |
| A04 | Após criar uma avaliação com selecionadas, a página acrescenta a avaliação confirmada à lista local e atualiza destinos e barra lateral. Com a proposta de exclusão atômica de avaliação aplicada, remove a avaliação da lista local somente após o commit, sem nova consulta de avaliações. |
| A05 | Uma resposta do carregamento inicial que termine depois da desmontagem ou da troca de UID não atualiza a lista. Rejeições da consulta são tratadas sem rejeição de Promise não capturada. |

## Criação atômica de avaliação com selecionadas

| ID | Comportamento esperado |
| --- | --- |
| N01 | Cancelar a solicitação de nome, informar apenas espaços ou não ter questões disponíveis para copiar não grava documentos nem altera a seleção. Nome válido é salvo sem espaços nas extremidades. |
| N02 | Uma criação bem-sucedida persiste a avaliação e uma cópia independente de cada questão escolhida no mesmo lote. Os documentos de origem permanecem inalterados. |
| N03 | As cópias recebem avaliacaoId e avaliacaoNome do novo destino, professorId correto e origem copia_banco; múltiplas preservam alternativas e resposta, e discursivas recebem opcoes e respostaCorreta nulos e preservam o espelho. |
| N04 | Cada cópia registra questaoOrigemId com o ID do documento que foi copiado e recebe um novo ID. A ordem segue a ordem da lista de questões escolhidas. |
| N05 | A rejeição do lote, incluindo uma falha em uma cópia ou limites do serviço, não deixa a avaliação ou parte das cópias gravadas. A seleção permanece e o usuário recebe erro, podendo tentar novamente. |
| N06 | Enquanto a criação estiver pendente, o botão mostra carregamento e fica desabilitado; chamadas repetidas do mesmo comando não iniciam outra criação. O bloqueio é liberado após sucesso ou rejeição. |
| N07 | Após a confirmação, a nova avaliação aparece na barra lateral e nos destinos disponíveis sem recarregar a página. Sua data de criação permanece compatível com a ordenação por toMillis e, ao abrir a nova avaliação, suas cópias aparecem. |
| N08 | A operação copia a seleção capturada no início. Ao concluir, remove da seleção somente os IDs capturados, preservando outras questões selecionadas enquanto a gravação estava pendente. |
| N09 | A separação entre adicionar cópias ao lote e confirmar o lote mantém os fluxos de importação do banco e envio para avaliação existente, incluindo erros, quantidade de documentos e ausência de gravações parciais. |

## Exclusão atômica das questões selecionadas

| ID | Comportamento esperado |
| --- | --- |
| D01 | Sem seleção ou ao cancelar a confirmação, não solicitar exclusões nem alterar questões, seleção ou edição. A confirmação informa a quantidade capturada para exclusão. |
| D02 | Confirmar remove exatamente os documentos selecionados, incluindo selecionadas ocultas pela busca, preservando questões não selecionadas. |
| D03 | Se o lote for rejeitado, incluindo falha em uma exclusão ou limites do serviço, nenhum documento desse lote é removido. A lista e a seleção permanecem, o usuário recebe erro e pode tentar novamente. |
| D04 | Após a confirmação, remover os IDs excluídos da lista e da seleção; encerrar a edição apenas se a questão editada estiver entre as excluídas. Ocultar ações em lote quando não houver mais selecionadas. |
| D05 | Durante a exclusão, mostrar processamento, bloquear repetição e desabilitar os controles da lista e os botões de envio, criação, exclusão de selecionadas e exclusão de avaliação. Liberar os controles ao concluir ou rejeitar. |
| D06 | As atualizações funcionais preservam questões e seleções com outros IDs que tenham sido acrescentadas enquanto a gravação estava pendente. |
| D07 | Criação de avaliação e exclusão de selecionadas compartilham o bloqueio de operação em lote; uma não inicia enquanto a outra estiver pendente. A criação continua preservando os cenários N01 a N09, incluindo seleção de outras questões durante sua espera. |
| D08 | Executar as exclusões em um único commit, sem dividir silenciosamente em vários lotes. Chamadas repetidas do comando enquanto pendente não iniciam outro lote ou outra confirmação. |

## Exclusão atômica de avaliação

| ID | Comportamento esperado |
| --- | --- |
| X01 | Cancelar a primeira confirmação preserva tudo e não consulta nem grava. Na segunda confirmação, OK exclui as questões e Cancelar as preserva como avulsas; verificar explicitamente essa diferença. |
| X02 | Consultar as questões vinculadas diretamente no servidor, incluindo questões ausentes da lista local ou ocultas pela busca. Falha da consulta ou indisponibilidade do servidor impede iniciar o lote. |
| X03 | No modo de apagar questões, excluir a avaliação e os documentos retornados em um único commit, preservando questões de outras avaliações e cópias independentes em outros destinos. Uma avaliação sem questões também pode ser excluída. |
| X04 | No modo de preservar questões, excluir a avaliação e definir avaliacaoId e avaliacaoNome como null nas questões retornadas no mesmo lote; preservar conteúdo, ID e demais metadados. Ao abrir Avulsas, conferir a persistência. |
| X05 | Se a consulta encontrar questão de outro professor, abortar sem gravações. Se o lote for rejeitado, inclusive por limites do serviço, não aplicar parte das gravações; preservar a interface, apresentar erro e permitir nova tentativa. |
| X06 | Enquanto consulta e commit estiverem pendentes, bloquear filtros, painel, navegação interna para Dashboard e repetição da operação; compartilhar o bloqueio com criação e exclusão de selecionadas. Liberar após sucesso ou falha. |
| X07 | Impedir iniciar a exclusão com carregamento, formulário de criação/edição ou modal aberto; não descartar rascunhos. Após sucesso, remover a avaliação da lista local e dos destinos, limpar filtro, questões, seleção, edição e busca, sem nova consulta de avaliações. |
| X08 | A garantia do lote abrange os documentos retornados pela consulta. Não interpretar como resolvida a concorrência de outra aba que crie ou revincule questões entre consulta e commit; a proteção entre clientes permanece pendente para o trabalho de backend e regras. |

## Carregamento de questões e consultas extraídas

| ID | Comportamento esperado |
| --- | --- |
| L01 | As consultas extraídas preservam as avaliações e suas ordenações, os filtros Todas, Avulsas e por avaliação e a lista de importação, incluindo sua ordenação e exclusão de questões diretamente vinculadas ao destino. Usar o ID real do documento ao converter os resultados. |
| L02 | Ao iniciar A e depois B, concluir B antes de A deve manter filtro e questões de B; o sucesso tardio de A não substitui a lista. Conferir também A → B → A com três solicitações independentes. |
| L03 | Uma solicitação antiga que termine enquanto a atual está pendente não encerra o indicador de carregamento, tanto em sucesso quanto em rejeição. |
| L04 | Uma rejeição antiga não apresenta mensagem de erro nem altera a lista ou o indicador da consulta atual. Controlar as Promises para validar sem depender da velocidade do emulador. |
| L05 | Uma rejeição da consulta atual encerra o carregamento e apresenta mensagem de erro com orientação para tentar novamente; selecionar a pasta novamente limpa o erro e pode carregar os dados com sucesso. Resultado vazio bem-sucedido não é apresentado como erro. |
| L06 | A limpeza do efeito na desmontagem ou troca do professor invalida solicitações pendentes anteriores, impedindo que seus resultados, erros e finally atualizem o estado depois dessa limpeza. Não interpretar esse critério como reinicialização completa de todos os estados da página na troca de usuário. |
| L07 | Preservar limpeza de seleção, busca e edição ao trocar filtros e o bloqueio da troca durante a exclusão de avaliação. Invalidar respostas não cancela consultas já enviadas e não deve ser apresentado como redução de leituras do Firestore. |

## Gravações simples extraídas para serviço

| ID | Comportamento esperado |
| --- | --- |
| S01 | salvarConfiguracoesDaAvaliacao atualiza apenas a avaliação indicada e propaga rejeições. O comando do hook atualiza avaliação e filtro local somente após sucesso; em falha, o modal mantém rascunho, mensagem e possibilidade de tentar novamente conforme C07 e C08. |
| S02 | criarQuestaoNoBanco cria exatamente um documento e retorna seus dados com o ID real. O hook mantém a verificação de usuário e a inclusão conforme o filtro, e a página fecha o formulário somente após sucesso. Preservar F01 a F03 e F11. |
| S03 | atualizarConteudoQuestao aplica formatarConteudoQuestao, grava apenas os campos retornados no documento indicado e devolve esse conteúdo somente após confirmação. Preservar metadados e questões não editadas conforme F04 e atualizar a apresentação local após sucesso. |
| S04 | Rejeições das gravações são propagadas ao formulário ou modal, sem atualizar antecipadamente a lista nem encerrar a edição. O serviço não apresenta alertas, confirmações nem altera estado React; os fluxos de cópia, exclusão e Dashboard permanecem com suas validações anteriores. |

## Exclusões extraídas para serviço

| ID | Comportamento esperado |
| --- | --- |
| P01 | excluirQuestaoDoBanco remove somente o documento indicado e propaga falhas para o cartão, preservando Q08 a Q10. A confirmação continua na página, o hook atualiza as questões e a página limpa a seleção somente após sucesso. |
| P02 | excluirQuestoesDoBanco recebe os IDs capturados, elimina repetições e usa um único commit; coleção vazia não inicia gravação. Preservar D01 a D08, incluindo bloqueios, seleção em falha e ausência de exclusões parciais. |
| P03 | excluirAvaliacaoDoBanco consulta as questões no servidor e conserva a verificação de professor e o lote único para excluir ou desvincular questões junto da avaliação. Propagar rejeições sem alertas no serviço; preservar X01 a X08 e manter confirmações, bloqueios e atualizações locais na página. |

## Cópias e criação de avaliação extraídas para serviço

| ID | Comportamento esperado |
| --- | --- |
| T01 | copiarQuestoesParaAvaliacao recebe professorId, destino e escolhidas explicitamente, usa o formatador compartilhado e retorna as cópias somente após um único commit. Preservar os fluxos I01 a I10 e E01 a E10, incluindo documentos de origem, IDs novos, ordem, metadados e falhas sem cópias parciais. |
| T02 | criarAvaliacaoComQuestoes grava a avaliação e suas cópias no mesmo lote e devolve a avaliação com ID real e Timestamp compatível com a ordenação somente após sucesso. Preservar N01 a N09 e o bloqueio compartilhado com exclusões; a montagem de cópias não deve executar um commit separado. |
| T03 | BancoQuestoes usa o serviço para os acessos persistentes anteriormente diretos e remove as funções locais de montagem/cópia e os imports de db, Firestore e formatarQuestaoParaBanco que ficaram sem uso. Confirmações, erros, lista local e seleção continuam na página; rejeições do serviço não atualizam a interface como sucesso. |

## Extração do carregamento para useBancoQuestoes

| ID | Comportamento esperado |
| --- | --- |
| H01 | useBancoQuestoes concentra as listas de avaliações e questões, o filtro atual, o carregamento e seu erro. A página consome uma única instância do hook, sem duplicar os estados e o efeito removidos. Com a proposta de cópias aplicada, o retorno público oferece dados e comandos, sem expor setAvaliacaoes, setFiltroAtual ou setQuestoes. Preservar A01 a A05 e L01 a L07. |
| H02 | O comando carregarQuestoes da página mantém o bloqueio durante exclusão de avaliação e limpa busca, edição, seleção e formulário antes de delegar ao comando do hook. O alias carregarQuestoesDoFiltro impede recursão acidental. |
| H03 | Os comandos do hook atualizam dados após sucesso; removerQuestao e removerQuestoes atualizam a lista e removerAvaliacao remove a avaliação e limpa filtro e questões. Com a proposta de cópias aplicada, importarQuestoes acrescenta as cópias à lista, enviarQuestoesParaAvaliacao preserva a lista exibida e criarAvaliacao acrescenta a avaliação ordenada. A página conserva confirmações, bloqueios, seleção, edição e fechamento dos formulários. Preservar os comportamentos anteriores e a propagação de erros. |
| H04 | A exclusão individual da página inclui removerQuestao nas dependências do useCallback; removerQuestao usa useCallback no hook e permanece estável quando suas dependências não mudam. Com a proposta de cópias aplicada, buscarQuestoesParaImportar permanece estável enquanto professorId não muda e o alias importarQuestoes: confirmarImportacaoDoBanco mantém o contrato do modal. A extração do hook não deve ser apresentada como isolamento de renderizações; preservar Q06 e as demais validações de renderização. |

## BarraLateralBanco

| ID | Comportamento esperado |
| --- | --- |
| B01 | Exibir os filtros globais Todas e Avulsas e as avaliações recebidas, preservando sua ordem. Selecionar um filtro global envia seu tipo; selecionar uma avaliação envia o tipo avaliacao e o objeto correspondente para o comando da página. |
| B02 | Destacar o filtro atual. Avaliações exigem tipo avaliacao e ID correspondente, evitando destaque incorreto quando um ID coincidir com o nome de um filtro global. Preservar operação com nomes longos e uso do teclado. |
| B03 | Buscar por nome sem distinguir maiúsculas de minúsculas e sem realizar consultas ao Firestore. Alterar a busca não muda o filtro aberto, as questões, a seleção ou a edição. Limpar a busca restaura a lista. |
| B04 | Exibir mensagem quando não houver avaliações disponíveis ou quando a busca não encontrar avaliações. Atualizações das avaliações recebidas por criação, exclusão e configuração devem aparecer conforme a busca local em vigor, sem remontar a barra lateral ao trocar filtros. |
| B05 | Durante a exclusão de avaliação, bloquear busca e botões da barra lateral, incluindo uso do teclado, preservando o inert do painel e a guarda no comando da página. Após sucesso ou falha, liberar os controles. |
| B06 | Digitar na busca local não renderiza novamente BancoQuestoes nem seus cartões. Instrumentar renderizações após a montagem e considerar StrictMode; mudanças de filtro, avaliações e bloqueio podem atualizar o componente legitimamente. |

## BarraAcoesBanco

| ID | Comportamento esperado |
| --- | --- |
| K01 | Com a proposta de ações compartilhadas aplicada, exibir o título do filtro em todas as larguras. A partir de 62em, apresentar ações gerais em botões na mesma linha, incluindo Adicionar questão e, quando uma avaliação estiver aberta, Configurações, Resultados, Importar e Excluir avaliação em vermelho. |
| K02 | Cada ação chama seu callback uma vez. A página mantém a navegação para os resultados do ID correto, a abertura dos modais e a limpeza de editandoId ao abrir nova questão. |
| K03 | Adicionar questão fica desabilitado enquanto seu formulário estiver aberto. Com a proposta de ações compartilhadas aplicada, todos os botões de ação ficam desabilitados durante operações em lote; Excluir avaliação mostra indicador durante sua execução. Preservar o status externo e o inert do painel durante essa exclusão. |
| K04 | Preservar as confirmações e recusas da exclusão de avaliação, incluindo formulário aberto e opção de manter questões como avulsas. O componente não realiza consultas, gravações, confirmações ou navegação diretamente. |
| K05 | Com a proposta de ações compartilhadas aplicada, os botões gerais permanecem em linha a partir de 62em, sem dropdown. Títulos longos podem quebrar linha sem sobrepor controles. Abaixo de 62em, as ações ficam no menu flutuante, mantendo o título no painel. Preservar formulários, busca e critérios anteriores de seleção e operações em lote. |

## BarraAcoesSelecionadas

| ID | Comportamento esperado |
| --- | --- |
| V01 | Sem selecionadas, não exibir a barra. Com a proposta de ações compartilhadas aplicada, a partir de 62em exibir contador e botões de envio, criação de avaliação e exclusão na mesma linha. Abaixo disso, apresentar o contador no acionador flutuante contextual. Contar também selecionadas ocultas pela busca. |
| V02 | Cada ação chama o callback correto, mantendo na página a validação de destino, a solicitação de nome e as confirmações de exclusão. O componente não mantém outra cópia da seleção nem grava documentos diretamente. |
| V03 | Com a proposta de ações compartilhadas aplicada, durante qualquer operação em lote os botões desktop, acionadores móveis e itens de ações ficam desabilitados. Durante criação ou exclusão das selecionadas, o botão desktop correspondente e o acionador contextual mostram indicador. Preservar o bloqueio por ref da página contra chamadas repetidas. |
| V04 | Preservar N08: durante a criação, a lista continua permitindo selecionar outras questões e o contador acompanha a seleção atual; a conclusão limpa apenas os IDs capturados no início. Durante exclusão das selecionadas, preservar o inert da lista e os critérios D01 a D08. |
| V05 | Ao excluir ou enviar a última selecionada com sucesso, ocultar a barra ou o acionador contextual; cancelar ou falhar preserva a seleção conforme os critérios anteriores. No desktop, conferir contador e botões em linha; no celular, conferir menu acessível pelo teclado e o contador do acionador. |

## Datas e ordenação do Banco de Questões

| ID | Comportamento esperado |
| --- | --- |
| R01 | dataEmMilissegundos converte Timestamp do Firestore, Date válido, número em milissegundos e texto ISO com fuso explícito representando o mesmo instante para o mesmo número. Preservar 0 e valores negativos válidos; não interpretar números como segundos. |
| R02 | Datas ausentes, null, texto vazio ou inválido, Date inválido, NaN, Infinity e objetos comuns sem conversão suportada retornam 0. Booleanos não são tratados como datas. O fallback é apenas para comparação, sem sobrescrever os documentos. |
| R03 | compararPorDataCriacaoCrescente ordena questões da mais antiga para a mais recente; compararPorDataCriacaoDecrescente ordena avaliações e lista de importação da mais recente para a mais antiga. Datas com fallback 0 se posicionam como o instante de referência 1970-01-01T00:00:00Z, e não necessariamente no final. |
| R04 | A ordenação local após criar avaliação usa o mesmo comparador do carregamento inicial. Abrir ou recarregar avaliações e questões com formatos suportados misturados ou datas ausentes não falha por chamar toMillis em um valor sem esse método. Datas iguais mantêm sua ordem relativa na lista de entrada. |
| R05 | O utilitário não altera dataCriacao nem outros campos dos objetos comparados. Preservar cópias, ordem das questões escolhidas e criação atômica conforme N02 a N09; o trabalho desta etapa não migra documentos nem modifica as telas de prova e resultados. |

## Layout responsivo e menus

| ID | Comportamento esperado |
| --- | --- |
| U01 | Com a proposta de ações compartilhadas aplicada, a navegação lateral começa em 75em; abaixo disso, usar Drawer e uma coluna. Botões de ações em linha começam em 62em; abaixo disso, usar acionadores flutuantes. Conferir larguras de 320, 360, 390, 768, 1024 e 1280 pixels sem rolagem horizontal da página causada pelo layout e barras. Conteúdos largos devem continuar contidos na região da questão. |
| U02 | O botão de pastas abre Drawer com busca e filtros. Selecionar um filtro fecha o Drawer e carrega a pasta correta. Escape, fechamento e clique fora funcionam; ao fechar, o foco retorna adequadamente. Redimensionar para desktop fecha a sobreposição e libera a rolagem da página. |
| U03 | A busca da navegação tem um único estado compartilhado entre a apresentação lateral e o Drawer. Fechar, reabrir e redimensionar preserva seu valor. Somente a apresentação visível deve participar da navegação por teclado; não duplicar consultas ao Firestore pela presença das duas apresentações. |
| U04 | Durante exclusão de avaliação, preservar a guarda da página, o inert do painel, o bloqueio dos filtros e do botão de abertura do Drawer. Os acionadores flutuantes em Portal recebem bloqueio explícito e não devem permitir comandos por fora do inert. Liberar controles após sucesso ou rejeição. |
| U05 | Manter navegação para Dashboard pelo botão Voltar, título legível, painel sem largura mínima que force transbordamento e mensagem inicial adequada tanto com barra lateral quanto com Drawer. Validar com nomes de avaliação longos e textos em escala ampliada. |
| U06 | A alteração não modifica os serviços, o hook, as gravações, as confirmações ou a captura de selecionadas. Preservar especialmente N08, D05 e X01 a X08. A aparência é pendente de validação no navegador; lint, CSS compilado ou existência de ícones não comprovam aprovação visual. |

## Ações flutuantes compartilhadas com desktop

| ID | Comportamento esperado |
| --- | --- |
| Z01 | Abaixo de 62em, manter o acionador geral no canto inferior direito, inclusive sem pasta selecionada. Nesse estado inicial, Adicionar questão abre o formulário compartilhado e permite salvar como avulsa ou escolher uma avaliação; fechar o formulário restaura a mensagem inicial, sem abrir outra pasta automaticamente. |
| Z02 | Com seleção, exibir acima do acionador geral um segundo acionador com ícone de seleção e quantidade. Ao zerar a seleção, removê-lo; preservar a contagem de itens ocultos pela busca. |
| Z03 | Abrir apenas um conjunto de ações por vez, com fundo escurecido, rótulos, ícones, fechamento visível, Escape, clique fora e foco controlado. Conservar o conjunto apresentado durante a animação de saída, sem trocar para as ações do outro menu. |
| Z04 | Após escolher uma ação, esperar o término do fechamento antes de executar seu callback uma vez. Verificar abertura dos modais de compartilhamento, importação e envio sem disputa de foco, além de navegação, criação e confirmações de exclusão. |
| Z05 | Desktop e celular usam as mesmas definições de ações, estados de bloqueio e callbacks. Configurações, Resultados, Importar e Excluir avaliação só aparecem com avaliação aberta; exclusões aparecem em vermelho. Fechar sem escolher não grava nem altera seleção. |
| Z06 | Reservar espaço no fim da página para os dois acionadores e respeitar áreas seguras do aparelho. Em telas baixas, permitir rolagem das ações sem cortar o fechamento. Redimensionar para desktop fecha a sobreposição e oculta os acionadores; conferir teclado virtual e ausência de sobreposição dos controles com os últimos cartões. |
| Z07 | Durante carregamento ou operação em lote, bloquear acionadores e ações. Ao abrir outros modais da página, suspender os acionadores. Após iniciar criação de avaliação, o menu deve estar fechado e a lista continuar permitindo selecionar outras questões conforme N08. Durante exclusão, manter os bloqueios anteriores. |

## Responsividade: base global

| ID | Comportamento esperado |
| --- | --- |
| RG01 | O reset global fica em index.css, com box-sizing border-box, margens zeradas e fallback de altura; Login.css não define reset global nem esconde horizontalmente o aplicativo inteiro. |
| RG02 | No tamanho de fonte padrão, o banco usa padding de página/painel de 12/12 px abaixo de 576 px, 16/20 px entre 576 e 1199 px e 24/20 px a partir de 1200 px. A largura máxima da página é 75rem. |
| RG03 | Conferir as transições 575/576, 991/992 e 1199/1200 px. O banco usa uma coluna e Drawer abaixo de 75em, navegação lateral a partir de 75em, acionadores flutuantes abaixo de 62em e ações em linha a partir de 62em. |
| RG04 | O login continua acessível em retrato e paisagem, incluindo altura reduzida e rolagem até o botão de entrada. |
| RG05 | Os últimos cartões continuam alcançáveis; preservar a reserva inferior dos acionadores e a área segura. Abrir e fechar Drawer e modais restaura a rolagem. |
| RG06 | Os estilos globais não alteram seleções, rascunhos, filtros ou operações de persistência. Transbordamentos restantes devem ser atribuídos ao elemento responsável, sem mascará-los com overflow-x hidden global. |

## Responsividade: conteúdo compartilhado

Os critérios RC descrevem a segunda etapa, presente no código e relatada como concluída pelo usuário. A automação continua pendente.

| ID | Comportamento esperado |
| --- | --- |
| RC01 | Banco, importação, prévia formatada do formulário, prova e relatórios usam os estilos compartilhados de quill-content; retirar as três definições duplicadas de dentro dos componentes sem remover os demais estilos da prova. |
| RC02 | Texto e URLs longos quebram dentro do enunciado ou alternativa, sem alargar a página. Conferir a região do conteúdo em larguras de 320, 360, 390 e 1280 px. |
| RC03 | Imagens e seus contêineres do SunEditor respeitam a largura disponível e preservam proporção. Imagens com largura definida menor que o espaço disponível não devem ser expandidas à força; verificar imagens antigas e novas, isoladas e em tabelas. |
| RC04 | Tabelas largas permanecem tabelas e podem ser percorridas horizontalmente na região do enunciado ou alternativa; a página externa não deve alargar por causa do conteúdo. |
| RC05 | Fórmulas KaTeX curtas e longas preservam sua estrutura, incluindo frações, expoentes, raízes, matrizes e vetores SVG. Fórmulas largas continuam alcançáveis pela rolagem local. |
| RC06 | Alternativas preservam letra, seleção e indicação de acerto. A prévia HTML do formulário recebe quill-content; abrir o editor completo e salvar/cancelar mantém os critérios F08 a F10. |
| RC07 | Conferir a prévia de impressão com texto, imagem, tabela e fórmula. A região compartilhada libera overflow na impressão, sem depender da posição anterior de rolagem. Registrar tabelas/fórmulas que ainda excedam a largura da folha para o ajuste específico dos relatórios. |
| RC08 | As mudanças são de apresentação e não reescrevem o HTML salvo nem modificam respostas, correção ou documentos no Firestore. Conferir também os usos no resultado do aluno e na auditoria do professor. |

## Responsividade: formulário e SunEditor

Os critérios RF incorporam a correção para preservar o desktop compacto, aplicada no código e relatada como melhor pelo usuário. A automação continua pendente; esse relato não representa aprovação individual de todos os cenários.

| ID | Comportamento esperado |
| --- | --- |
| RF01 | Manter letra, lápis, conteúdo e remoção na mesma linha no desktop e no celular, inclusive na inserção manual e edição do banco e no Dashboard. No móvel, usar gap de 6 px e permitir que o campo ocupe o espaço restante; fórmulas largas mantêm rolagem local e abertura do editor completo. Rodapés continuam em coluna abaixo de 48em. |
| RF02 | No desktop, controles das alternativas medem 28 por 28 px, campos usam seus tamanhos nativos e a prévia formatada tem altura mínima de 36 px. Abaixo de 48em, controles medem 36 por 36 px, ficam centralizados verticalmente em relação ao campo e campos usam fonte de 1rem e altura mínima de 44 px. Conferir também os rótulos de tipo de questão no celular. |
| RF03 | Preservar seleção correta, conteúdo e reindexação das alternativas. Desabilitar remoção com duas alternativas e inclusão com 26; manter as guardas existentes. A prévia formatada abre por clique, Enter ou Espaço, e o foco é visível. |
| RF04 | Os rodapés preservam salvar, cancelar, adicionar abaixo e excluir conforme as propriedades recebidas. No desktop, manter botões compactos com altura mínima de 36 px; no celular, empilhar com altura mínima de 44 px. Rótulos extensos quebram sem transbordamento. Conferir também o botão de adicionar alternativa e o rodapé do modal. |
| RF05 | Abaixo de 48em, o modal de alternativa ocupa a tela; acima disso permanece centralizado. Clicar fora não fecha. Redimensionar e girar o aparelho preservam a instância do editor e o rascunho; Concluir e Cancelar preservam F09. |
| RF06 | Abaixo de 360 px de largura da toolbar, apresentar negrito, itálico, imagem e fórmula diretamente, com os demais recursos no grupo Mais opções. Nas larguras desktop relatadas pelo usuário, apresentar a toolbar completa. Preservar os 14 recursos e conferir inicialização, redimensionamento e tela cheia sem reinicializar o conteúdo. |
| RF07 | No desktop, preservar os botões de 30 por 30 px da toolbar e a fonte padrão de 14 px do editor. Abaixo de 48em de viewport, usar toolbar de 40 por 40 px e fonte de 16 px no editor. A simulação de ponteiro coarse, isoladamente, não deve ampliar os controles no viewport desktop. Conferir 320, 360, 390 e 1280 px. |
| RF08 | Diálogos nativos de imagem, link e fórmula respeitam a largura e a altura disponíveis, permitindo rolagem até os controles de fechamento e confirmação. Conferir teclado virtual, orientação paisagem e área segura, inclusive dentro do modal Mantine. |
| RF09 | Preservar F08 a F12: HTML antigo, fórmulas e imagens, captura do enunciado antes de 300 ms, callbacks de revisão da IA e bloqueios durante gravação. A toolbar não depende de novos estados React nem altera as chaves usadas para resetar os editores. |
| RF10 | Retirar a contenção e as container queries introduzidas na primeira proposta do formulário. Não aplicar contenção de layout ao ancestral do SunEditor. Tela cheia e diálogos fixed do editor devem continuar ocupando a área esperada. Não alterar dados ou serviços do Firestore nesta etapa. |

## Responsividade: cards e acabamento do banco

Os critérios RB incorporam a revisão aplicada da quarta etapa: retirar o selo visível Correta e preservar o destaque verde. O usuário relatou melhora e autorizou prosseguir; a automação de cada cenário continua pendente.

| ID | Comportamento esperado |
| --- | --- |
| RB01 | A partir de 48em, preservar cards com padding de 20 px e botões Editar/Excluir no tamanho xs. A alternativa correta fica destacada em verde, sem selo visível. Manter cabeçalho compacto e comparação visual com a apresentação já aprovada pelo usuário. |
| RB02 | Abaixo de 48em, usar padding de 12 px no card; identificação e ações ficam em regiões separadas. Editar e Excluir compartilham uma linha com larguras iguais e altura mínima de 40 px; o rótulo de seleção oferece altura de 40 px sem alterar seu comportamento. |
| RB03 | Remover o selo visível Correta no desktop e no celular. A alternativa correspondente a respostaCorreta preserva fundo e borda verdes e contém identificação Alternativa correta em VisuallyHidden para leitores de tela. Usar apenas duas colunas para letra e conteúdo, sem terceira coluna ou linha reservada ao selo. Gabarito ausente não deve gerar destaque ou identificação de correta. |
| RB04 | Espelhos de resposta preservam quebras de linha e acomodam palavras extensas sem alargar o card. Conferir discursivas com e sem espelho e títulos de identificação longos. |
| RB05 | Preservar gap de 20 px entre questões e padding de 20 px nos formulários no desktop. No celular, usar 12 px nesses espaços. A busca continua fluida, possui nome acessível e usa fonte de 1rem no celular. |
| RB06 | Conferir imagens, tabelas e fórmulas em enunciados e alternativas nos cards, incluindo a alternativa correta. Preservar RC02 a RC06 e a rolagem local, sem transbordamento causado pelos novos grids. |
| RB07 | Preservar Q01 a Q10: selecionar uma vez pelo checkbox/rótulo, editar o item correto, excluir com bloqueios e feedback, manter erro e liberar após rejeição. A extração dos estilos não deve alterar callbacks, serviços ou memoização; preservar também os bloqueios em lote e N08. |
| RB08 | Abrir criação e edição em larguras de 320, 360, 390 e 1280 px, inclusive criação sem pasta selecionada. Redimensionar preserva rascunho e seleção. Conferir o último cartão, a reserva dos acionadores flutuantes e o retorno de Salvar/Cancelar à lista. |

## Responsividade: modais compartilhados

Os critérios RM descrevem a quinta etapa, presente no código, com autorização do usuário para prosseguir. Os filtros estão no topo e somente questões rolam. Cancelar foi mantido por decisão do usuário. Os estilos do X usam classNames.close, com destaque vermelho somente na importação e tamanho reduzido no celular. A automação dos cenários continua pendente.

| ID | Comportamento esperado |
| --- | --- |
| RM01 | Importação e envio permanecem centralizados em janelas sobrepostas no celular, preservando margens e fundo escurecido visível; não adicionar fullScreen. No desktop, conservar size xl na importação e o tamanho padrão no envio. O modal de configurações permanece sem mudanças. Conferir também a abertura inicial já com o viewport móvel. |
| RM02 | Redimensionar e girar o aparelho preservam busca, origem, seleção e destino. A adaptação usa CSS, sem remontar os formulários nem repetir a consulta de importação. |
| RM03 | Na importação, manter contador, Cancelar e Copiar para avaliação no rodapé. No envio, manter Cancelar e Confirmar cópia. Abaixo de 48em, ações usam largura disponível e altura mínima de 40 px; no desktop, preservar botões compactos. Rótulos longos podem quebrar dentro do botão no celular. Na importação entre 36em e 48em de largura e abaixo de 30em de altura, contador e grupo de ações compartilham uma linha quando couberem. Revalidar a área disponível para as questões em paisagem após manter os dois botões. |
| RM04 | Títulos e nomes de origem extensos quebram sem deslocar o fechamento. Busca e selects ficam contidos; abaixo de 48em usam fonte de 1rem e altura mínima de 40 px. O botão de fechar usa --cb-size 36px e --cb-icon-size 20px abaixo de 48em na classe fechar compartilhada por importação e envio, preservando tamanhos desktop. Aplicar os estilos de fechamento pela chave classNames.close, conforme o Mantine instalado. Somente na importação, destacar o X com ícone vermelho, fundo e borda em tons de vermelho, foco visível e nome acessível Fechar importação; manter a ação como fechamento sem gravação. Respeitar área segura inferior no corpo desses dois modais. |
| RM05 | Na importação, manter uma única região de rolagem vertical somente para questões, carregamento e lista vazia. Título, busca, filtro, mensagem de erro e rodapé ficam fora dela. Organizar busca e origem em uma coluna abaixo de 36em e em duas a partir desse limite, sem encolher os filtros. Usar o limite de altura do próprio Modal com layout flex e min-height 0 nos ancestrais da região rolável; conteúdo externo e corpo do modal não devem criar uma segunda rolagem. Contador, Cancelar e Copiar ficam alcançáveis, sem encobrir itens. A região usa scrollbar-gutter stable e os enunciados comuns quebram na largura disponível sem cortes ou expansão horizontal. Conferir 320x568, 390x844, paisagem 667x375, janela desktop baixa, muitos resultados, mensagens de erro e teclado virtual no aparelho; documentar limitações de viewport do navegador se presentes. |
| RM06 | Preservar I01 a I10 e E01 a E10, especialmente bloqueios de campos e fechamento durante gravações, rejeições com destino/seleção preservados e ausência de cópias parciais. O CSS não altera handlers nem serviços e não é aplicado ao modal de configurações, cujos critérios C01 a C09 continuam válidos. |
| RM07 | Conferir foco inicial, navegação por Tab, fechamento por Escape quando permitido e retorno de foco ao fechar, inclusive ao abrir pelo menu flutuante. A região Questões disponíveis para importar tem nome acessível e recebe foco para rolagem nativa por teclado; dar foco aos checkboxes deve trazê-los à área visível. Busca e select permanecem no topo ao rolar questões. Checkbox/rótulo/cartão continuam alternando uma única vez. |
| RM08 | Conferir carregamento, lista vazia, erro, muitos resultados e nomes de origem longos. No móvel, a origem pode ocupar linha própria. Enunciados com HTML, imagens, tabelas e fórmulas mantêm os estilos compartilhados e a seleção não se perde ao filtrar. |

## Responsividade: Dashboard

Os critérios RD descrevem a sexta etapa, aplicada no código e seguida de autorização do usuário para prosseguir. A automação permanece pendente; o lint e a compilação do CSS em memória não validam o comportamento no navegador.

| ID | Comportamento esperado |
| --- | --- |
| RD01 | Preservar Container size lg, padding vertical xl da página, padding xl dos três painéis e md dos cards de revisão a partir de 48em. Preservar tamanhos nativos dos botões e xs nas ações de recorte no desktop. O SimpleGrid mantém uma coluna abaixo de 62em e duas a partir desse limite. |
| RD02 | Abaixo de 48em, colocar título acima da navegação; organizar os botões de navegação em duas colunas com rótulos completos e altura mínima de 40 px. Conferir usuário admin e professor comum: Liberar Acessos só aparece para admin; Banco, Turmas e Sair preservam seus callbacks. |
| RD03 | No celular, página usa app-page-padding e painéis/cards usam padding de 12 px; preservar largura disponível do formulário e dos editores. Campos de PDF, modelo e nome da avaliação usam fonte de 1rem e altura mínima de 40 px. O escopo não reduz os campos de 44 px do FormularioQuestao nem altera toolbar e alternativas dos critérios RF. |
| RD04 | Conferir nome de usuário/email, arquivo PDF, modelo e status extensos sem alargar a página. A região body dos Alert permite encolhimento. Erros de carregamento, status de processamento e avisos de extração de imagens permanecem legíveis; nenhuma alteração reescreve HTML ou dados salvos. |
| RD05 | A barra de vínculo mantém campo e botão em linha no desktop e em coluna abaixo de 48em, com campo contido e botão de pelo menos 40 px. Digitar, vincular a avaliação e mostrar o estado Vinculado preservam estado local, validação, dados e memoização; resize não perde o nome nem cria outra avaliação. |
| RD06 | Nos dois modos de recorte, identificação e ações dos cards se organizam em coluna no celular; os quatro caminhos de botão de recorte mantêm rótulos completos, altura mínima de 40 px e abertura da questão/página correta. Conferir avisos de imagem pendente e já inserida, questões manuais e páginas múltiplas. No desktop, preservar organização compacta existente. |
| RD07 | No celular, o título da revisão quebra, Cancelar Tudo permanece alcançável, lista usa gap de 12 px e o botão Salvar Todas permite quebra de rótulo sem corte. Preservar adição abaixo, exclusão, salvamento individual, salvamento em lote e suas validações; não perder edições guardadas nas refs ao redimensionar nem remontar os formulários. Preservar conteúdo e estado após falha de gravação e a limpeza já existente após sucesso. |
| RD08 | Conferir 320, 360, 390, 767, 768, 991, 992 e 1280 px, retrato/paisagem, fonte ampliada, teclado virtual e conteúdo rico nos formulários. Comparar visualmente o desktop antes/depois, inclusive as duas colunas. O CSS do Dashboard não introduz contain ou container queries nos ancestrais do SunEditor e não modifica o modal de recorte, que pertence à etapa 12. Na futura automação, simular a IA e usar emuladores para gravações. |

## Responsividade: Turmas

Critérios recuperados das orientações anteriores. O usuário relatou funcionamento antes de prosseguir; a execução automatizada permanece pendente.

| ID | Comportamento esperado |
| --- | --- |
| RT01 | Preservar no desktop painel de 800 px, padding externo de 20 px e interno de 30 px, controles compactos, cabeçalho e formulário em linha. |
| RT02 | Abaixo de 48em, usar app-page-padding na página e 12 px no painel e itens; empilhar cabeçalho e formulário, alinhar Voltar no início e usar largura disponível para Criar. Resize preserva rascunho. |
| RT03 | Campo Nome da turma tem nome acessível, fonte móvel de 16 px e altura mínima de 44 px; botão móvel tem pelo menos 40 px. Enter mantém a criação e nomes vazios após trim são rejeitados. |
| RT04 | Nomes extensos quebram sem deslocar Excluir; identificar a turma no nome acessível da remoção. Muitos itens não criam rolagem horizontal nem outra área vertical interna. |
| RT05 | Carregamento tem status acessível; lista vazia usa padding desktop de 40 px e móvel de 24 px vertical e 12 px horizontal. Navegação permanece alcançável. |
| RT06 | Declarar o carregamento dentro do efeito antes da assinatura de autenticação; consultar pelo uid, limpar assinatura e preservar navegação para /banco. Resize não consulta novamente. |
| RT07 | Nos emuladores, criar com nome após trim, professorId e data; atualizar lista e limpar campo apenas após sucesso. Cancelar exclusão preserva dados; falhas de criação preservam rascunho e falhas de exclusão preservam item com feedback. |
| RT08 | Conferir 320, 360, 390, 767, 768 e 1280 px, orientação, fonte ampliada, teclado e foco. CSS de Turmas não modifica outras páginas. |

## Relatórios: consistência dos dados

O usuário informou funcionamento após a primeira correção funcional. RR06 e RR07 continuam como trabalho pendente de alinhamento dos dados; RR08 inclui verificações visuais ainda em andamento. Nenhum cenário é aprovado automaticamente por esse relato.

| ID | Comportamento esperado |
| --- | --- |
| RR01 | Em três objetivas com duas certas e uma errada e uma discursiva totalmente correta, mostrar três acertos e um erro. Preservar a nota salva no resumo. |
| RR02 | Respostas objetivas ausentes aparecem como Em branco no resumo por questão e no detalhe; não contam como acertos ou erros respondidos. Discursivas parcialmente corretas têm pontuação proporcional, sem contar como totalmente corretas ou totalmente erradas. |
| RR03 | Discursiva sem nota aparece pendente e sem seleção implícita de zero; zero explícito aparece corrigido. Professor e aluno mostram o mesmo percentual salvo; a nota permanece parcial enquanto há correções pendentes. |
| RR04 | Resumo e CSV correspondem aos dados salvos; alterações locais têm aviso. Exportar outra submissão não utiliza o rascunho da aberta; conferir CSV geral, individual e após salvar. |
| RR05 | Correção incompleta mantém status pendente; todas as notas informadas, inclusive zero, permitem status corrigido. Preservar cálculo proporcional, atualização local após sucesso e dados após falha. |
| RR06 | Pendente: aluno e professor devem consultar os mesmos dados persistidos da submissão, inclusive após correção manual. Respeitar a configuração de não exibir gabarito ao aluno. |
| RR07 | Pendente: verificar correspondência de IDs, ordem e letras das questões e alternativas, inclusive mais de oito opções. Definir preservação histórica antes de afirmar equivalência após editar ou remover questões. |
| RR08 | Conferir listagem de resultados e relatórios individuais em 320, 360, 390 e 1280 px; preservar desktop compacto, conteúdo rico e exportação de textos extensos. Impressão usa dados salvos identificando rascunhos e omite controles. |

## Responsividade: tabelas e alinhamento do relatório

Correção aplicada para a rolagem horizontal e os desalinhamentos relatados pelo usuário, que informou funcionamento. A execução automatizada continua pendente e o relato não aprova individualmente todos os cenários. As verificações cobrem o componente compartilhado pelo professor e pelo aluno.

| ID | Comportamento esperado |
| --- | --- |
| RV01 | Abaixo de 48em em tela, cada questão vira um bloco vertical com Questão, Tipo, Sua Resposta ou Resposta do Aluno, Gabarito / Esperado e Resultado. Nenhum campo é removido para acomodar a largura. |
| RV02 | Respostas e espelhos extensos quebram linhas e palavras sem reticências nem rolagem horizontal nas tabelas móveis, incluindo 320 px com o padding dos pais. Conferir discursivas e questões sem resposta. |
| RV03 | Usar a mesma transformação na tabela de monitoramento, preservando número, horário, tipo e detalhes de cada evento, inclusive textos longos e muitos alertas. |
| RV04 | No desktop preservar tabela, cores, tipografia e ações compactas. Na impressão manter tabela e permitir quebra do texto abreviado, omitir controles e verificar paginação e cabeçalhos. |
| RV05 | Cabeçalhos de questões se organizam em coluna no celular; letra e conteúdo das alternativas permanecem alinhados, com Gabarito ou Resposta do Aluno/Sua escolha na linha seguinte do conteúdo. Fórmulas e tabelas HTML mantêm rolagem local prevista em RC04 e RC05. |
| RV06 | Cabeçalho do professor empilha identificação e ações no celular, sem perder botões ou rótulos. Campo de correção fica contido, abaixo do rótulo, com fonte de 16 px e altura mínima de 40 px; não alterar opções, valores e salvamento. |
| RV07 | Manter cabeçalhos de coluna acessíveis mesmo quando visualmente ocultos no celular, papéis de tabela, grupos, linhas e células; rótulos visíveis repetidos não duplicam a leitura. Conferir leitura e navegação com leitor de tela. |
| RV08 | Conferir professor e aluno em 320, 360, 390, 767, 768 e 1280 px e retrato/paisagem; redimensionar preserva rascunho, notas e submissão. Os cards de métricas encolhem sem impor largura mínima de 140 px ao contêiner estreito. Não alterar dados ou cálculos nesta correção visual. |

## Responsividade: entrada da prova

Escopo revisado pelo usuário para a etapa 11: somente a identificação antes de iniciar, com Mantine. O QR code foi transferido para o modal do professor, conforme RQ01 a RQ08. Entrada ainda não aplicada; componente e integração verificados por lint em memória e CSS compilado. Os critérios de tela cheia verificam o comportamento atual, sem afirmar suporte em todos os navegadores.

| ID | Comportamento esperado |
| --- | --- |
| RE01 | Em 320, 360, 390, 767, 768 e 1280 px, apresentar painel de identificação em uma coluna, com no máximo 560 px, sem rolagem horizontal da página. Preservar controles desktop compactos; conferir orientação e teclado virtual. |
| RE02 | Preservar título da avaliação, modo livre ou com Google e condições atuais de acesso. Visualizar ou preencher a entrada não inicia prova, temporizador, monitoramento ou gravações. |
| RE03 | Com turmas cadastradas, exigir seleção e preservar o nome como valor. Sem turmas, exigir preenchimento manual. No modo livre, exigir identificação; nomes com menos de três caracteres após trim continuam rejeitados pela lógica existente. |
| RE04 | Para login e restrito, mostrar acesso Google, identificação da conta e troca de conta; impedir início sem usuário autenticado. Login, logout, cancelamento e falhas mantêm os handlers existentes. A simples autenticação não inicia a prova. |
| RE05 | A ação de iniciar mantém o submit existente, as validações, solicitação de tela cheia e passagem para prova. Redimensionar não perde nome ou turma nem reinstala os efeitos da página. Não introduzir hooks após retornos condicionais em Prova. |
| RE06 | A entrada do aluno não apresenta QR code nem painel de compartilhamento; manter o QR exclusivamente no modal do professor. Não incluir respostas, gabarito ou rascunhos na identificação. |
| RE07 | A entrada responsiva preserva nome e turma ao redimensionar e após atualizações de autenticação; estados continuam em Prova e não são duplicados no componente visual. |
| RE08 | Conferir rótulos, foco, teclado, nomes e emails extensos, fonte móvel de 16 px e controles móveis de pelo menos 44 px. Na passagem para prova, preservar questão ativa, rascunho, alertas, envio e relatório anteriores. Testes automatizados apenas quando solicitados. |

## Compartilhamento: QR code opcional no modal do professor

Nova proposta em substituição ao QR na entrada do aluno. A biblioteca qrcode.react 4.2.0 já está instalada. JSX e CSS verificados em memória; aplicação e validação visual continuam pendentes. Mostrar QR code é estado local de visualização, inicialmente falso, fora dos dados enviados ao Firestore.

| ID | Comportamento esperado |
| --- | --- |
| RQ01 | Ao abrir, Mostrar QR code está desmarcado. Marcar e desmarcar não grava no Firestore nem exige Salvar; fechar e reabrir restaura a opção desmarcada. Não incluir exibirQrCode nos dados de configuração persistidos. |
| RQ02 | Sem QR manter size lg; com QR usar size 64rem respeitando a largura disponível. Desabilitar novamente restaura o tamanho padrão, sem remontar o modal ou limpar campos. |
| RQ03 | A partir de 48em em desktop, QR ocupa uma coluna ao lado das configurações e do link. Campos mantêm largura utilizável e os controles seguem compactos; conferir 768, 1024 e 1280 px. |
| RQ04 | Abaixo de 48em, apresentar configurações, QR e link nessa ordem vertical. QR se adapta à largura disponível, tem limite de 320 px e não causa rolagem horizontal. Manter modal em janela e todas as ações alcançáveis em retrato e paisagem. |
| RQ05 | QR usa SVG preto em fundo branco com margem de quatro módulos; nome acessível identifica avaliação. Valor codificado é exatamente o link exibido e copiado, com origem atual e ID codificado no caminho; não incluir identidade, respostas ou rascunhos. Escanear abre identificação com as exigências da avaliação preservadas. |
| RQ06 | Preservar cópia existente, confirmação de sucesso e orientação manual se a API rejeitar. Conferir canal de teste e produção sem fixar domínio; testar leitura por outro aparelho usando endereço alcançável, não localhost do computador. |
| RQ07 | Durante gravação bloquear checkbox de QR junto com os demais campos; preservar C07 e C08, erro, rascunho, prevenção de envios repetidos e bloqueios de fechamento. Salvar as configurações originais não depende de exibir QR. |
| RQ08 | Alternar QR com campos preenchidos e redimensionar preserva datas, modo de acesso, limites e flags. Conferir Cancelar, X, Escape quando permitido, validação numérica, foco e rolagem em 320, 360, 390, 767, 768 e 1280 px. Nenhum cenário é aprovado apenas pelo lint. |

## Responsividade: botões principais do Dashboard

Proposta revisada para os botões principais do Dashboard: largura total dos campos e ações de IA no rodapé, substituindo o limite de 320 px e a centralização por margens. A aplicação e a validação visual pelo usuário permanecem pendentes; JSX passou no lint em memória sem erros ou avisos e CSS compilou sem avisos.

| ID | Comportamento esperado |
| --- | --- |
| RP01 | Nos três botões, ocupar 100% da largura dos respectivos campos, com fonte de 14 px, linha de 20 px e altura mínima desktop de 36 px. Abaixo de 48em, usar altura mínima de 44 px. Texto que precisar de mais linhas pode ampliar a altura sem corte. Substitui a proposta anterior de limite de 320 px e centralização por margens. |
| RP02 | Passar classes opcionais apenas às ações principais da geração e do formulário manual; preservar os tamanhos de outros botões, usos no Banco e cards de revisão. O seletor de Dashboard prevalece sobre padding e min-height existentes sem !important. |
| RP03 | Conferir 320, 360, 390, 767, 768, 992, 1280 e 1600 px, inclusive painel manual ocupando mais colunas, texto ampliado, carregamento e bloqueios. Nos cartões de IA, o conteúdo preenche o espaço livre e a ação fica no rodapé; em uma coluna, o cartão acompanha a altura natural do conteúdo, sem altura fixa ou posição absoluta. |
| RP04 | Extrair, gerar e salvar mantêm handlers, validações, prevenção de envios repetidos e resultados. A organização visual não altera persistência, modelo de IA ou grade dos painéis. Os estados de processamento e erro continuam visíveis. |
| RP05 | Na extração, status fica antes do botão; na geração, mensagens de processamento e erro ficam antes do fieldset e aviso de Gemini indisponível antes da ação. Alternar modo, abrir opções do Accordion e gerar erro preserva os campos e os bloqueios; nenhum aviso abaixo do botão desloca sua posição no rodapé dos cartões de IA. |

## Orientações para implementar os testes

- Executar gravações de integração nos emuladores, usando dados de teste próprios. Manter os serviços reais fora dos testes.
- Controlar a conclusão das operações assíncronas para verificar bloqueios, rejeições e respostas atrasadas de forma determinística.
- Conferir a persistência e os documentos de origem, além das mensagens e da interface.
- Para independência das cópias, alterar uma cópia e verificar que o documento de origem permanece com os dados anteriores.
- Instrumentar a contagem de renderizações para os cenários C09, I10, E09, F10, Q06 e B06; comparar as alterações locais após a montagem. Considerar as renderizações adicionais de desenvolvimento provocadas pelo StrictMode e as mudanças legítimas de propriedades, estado local e contexto.
- Registrar execução, resultado e evidência por cenário; não marcar como aprovado apenas porque o comportamento foi descrito ou o código passou no lint.

## Contagem inicial da base

Referência original para comparação ao final da refatoração: 6.586 linhas físicas, 5.818 linhas não vazias e 19 arquivos JS, JSX ou CSS em src. Comparar usando o mesmo conjunto de extensões e apresentar separadamente o crescimento de documentação, testes e backend.
