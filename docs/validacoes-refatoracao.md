# Validações da refatoração

Critérios para os testes automatizados dos três modais do Banco de Questões, do formulário compartilhado, dos cartões de questões e do consumo do contexto da rota protegida. Implementar e executar os testes quando o usuário solicitar. As validações funcionais manuais relatadas na conversa não representam execução automatizada destes cenários.

Situação da automação: todos os 56 cenários abaixo estão pendentes. O usuário informou funcionamento adequado após implementar o reaproveitamento do formulário e a extração do cartão; isso não representa execução automatizada dos cenários. Os cinco cenários do contexto da rota acompanham a próxima alteração proposta, ainda a ser aplicada pelo usuário.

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
| I05 | Cancelar sem copiar; ao reabrir, limpar busca e seleção e restaurar o filtro de todas. |
| I06 | Copiar somente as selecionadas, incluindo múltiplas e discursivas; fechar após sucesso e atualizar imediatamente a lista do destino. Preservar originais, criar documentos independentes e registrar questaoOrigemId. |
| I07 | Se o lote for rejeitado, manter o modal aberto e a seleção preservada, mostrar erro e não persistir parte das cópias. |
| I08 | Durante a cópia, bloquear busca, filtros, seleção, fechamento e novos envios. |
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
| A04 | Após criar uma avaliação com selecionadas ou excluir uma avaliação, a página recebe a lista atualizada retornada por buscarAvaliacoes e atualiza os destinos e a barra lateral. |
| A05 | Uma resposta do carregamento inicial que termine depois da desmontagem ou da troca de UID não atualiza a lista. Rejeições da consulta são tratadas sem rejeição de Promise não capturada. |

## Orientações para implementar os testes

- Executar gravações de integração nos emuladores, usando dados de teste próprios. Manter os serviços reais fora dos testes.
- Controlar a conclusão das operações assíncronas para verificar bloqueios, rejeições e respostas atrasadas de forma determinística.
- Conferir a persistência e os documentos de origem, além das mensagens e da interface.
- Para independência das cópias, alterar uma cópia e verificar que o documento de origem permanece com os dados anteriores.
- Instrumentar a contagem de renderizações para os cenários C09, I10, E09, F10 e Q06; comparar as alterações locais após a montagem. Considerar as renderizações adicionais de desenvolvimento provocadas pelo StrictMode e as mudanças legítimas de propriedades, estado local e contexto.
- Registrar execução, resultado e evidência por cenário; não marcar como aprovado apenas porque o comportamento foi descrito ou o código passou no lint.

## Contagem inicial da base

Referência original para comparação ao final da refatoração: 6.586 linhas físicas, 5.818 linhas não vazias e 19 arquivos JS, JSX ou CSS em src. Comparar usando o mesmo conjunto de extensões e apresentar separadamente o crescimento de documentação, testes e backend.
