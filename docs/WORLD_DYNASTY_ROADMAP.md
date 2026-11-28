# World Dynasty — visão e roadmap
Data: 2026-11-28
Estado: proposta de design para desenvolvimento futuro; não implementada. O utilizador pretende substituir terras fictícias por geografia real e expandir o jogo para além de 1800.

## Visão
Simulador de vida e dinastias multigeracional com geografia real e história alternativa. Começar como pessoa comum numa localidade real, acumular riqueza, relações e prestígio, chegar a senhor local, nobre, governante regional, rei, presidente, líder continental ou mundial. A família permanece o centro; perder poder não termina a partida. Sem final obrigatório por data ou título. Nome atual Heirs of Aldermere; eventual nome Heirs of the World é apenas proposta, disponibilidade não verificada.

## Início e geografia
- Escolher país, região e localidade por pesquisa ou receber localidade aleatória; ano inicial e profissão (camponês, soldado, comerciante, etc.).
- Exemplo de progressão alternativa: Sacavém → Lisboa → Portugal → federação europeia → governo mundial; Inglaterra: localidade inglesa → região → reino → eventual república/federação.
- Separar localidade física (ID estável, coordenadas, nomes) de território, soberania, fronteiras e governo, que variam ao longo da partida. Não confundir Inglaterra com Reino Unido nem presumir fronteiras atuais em 1200.
- Importar GeoNames (https://www.geonames.org/export/, atribuição CC BY) para localidades, nomes alternativos, população moderna de referência e códigos administrativos; Natural Earth (https://www.naturalearthdata.com/, domínio público) para cartografia de referência moderna. Dados históricos iniciais, datas de fundação e fronteiras por época requerem fontes separadas ou aproximações explicitamente assinaladas.
- Pré-processar dados em ficheiros compactos por país, carregados a pedido no jogo HTML/GitHub Pages; sem API paga necessária para dados estáticos. Incluir pequenas localidades quando disponíveis; não prometer cobertura integral. Pesquisa com normalização de acentos, homónimos distinguidos pela região, IDs estáveis.
- Gerar proceduralmente, de modo determinístico por seed, população simulada, famílias, negócios, propriedades, empregos, recursos e eventos de cada localidade, respeitando a era, região e dimensão. Só simular em detalhe a zona relevante; restantes regiões em agregados. Persistir alterações no save. Sem necessidade de desenhar todas as cidades à mão.
- Mapa com níveis local, regional, nacional, continental e mundial. Possibilidade de emigrar, casar, adquirir propriedades ou governar fora do país inicial.

## Eras e progressão
- Medieval até 1500; impérios 1500–1800; industrial 1800–1914; grandes guerras 1914–1945; superpotências 1945–1990; mundo moderno 1990–2050; espaço 2050–2300+ (datas indicativas, tecnologias e acontecimentos não são rigidamente determinados).
- Carreiras dinásticas, políticas, militares, empresariais, científicas, criminais e espaciais. Não obrigar a seguir um caminho único nem a passar por todos os títulos.
- Monarquias absolutas/constitucionais, repúblicas, impérios, federações, revoluções, golpes, mudanças de regime. Monarquias podem sobreviver até ao futuro. Títulos e poderes devem depender do sistema político e época. Presidente de uma Europa unificada e presidente mundial são cargos ficcionais condicionados à formação de federações. Não confundir com instituições atuais.
- Eleições, partidos fictícios, debates, popularidade, mandatos, oposição, ministros, legislação. Prestígio/fortuna herdáveis, cargos eletivos não automaticamente herdáveis.
- Governar: orçamento, impostos, saúde, educação, economia, comércio, forças armadas, diplomacia, estabilidade, população, investigação e infraestruturas.
- Mundo vivo: países com governantes e interesses simulados, alianças, guerras, tratados, alterações territoriais, crises, rebeliões e jornal de acontecimentos emergentes.
- Guerras abstratas com logística, economia, moral, ocupação e paz; evolução tecnológica por eras. Unificação por diplomacia, economia, dinastia ou conquista, sem vitória militar obrigatória.
- Ciência, medicina, energia, transportes, computação, IA e exploração espacial; tecnologias dependem de investimento.
- Árvore genealógica persistente, retratos, biografias, heranças, títulos e conquistas; vestuário, imóveis, veículos, interface e armas evoluem. Brasão familiar (leões, águias etc.) pode inspirar bandeira nacional, selo e emblema futuro.
- Objetivos alternativos: fortuna global, empresas, ciência, legado familiar, recuperar trono, unificar pacificamente, colonizar outros planetas. Continuar após vitória ou queda.

## Roadmap proposto
1. Auditar sistemas existentes e preservar saves (migração versionada), família, relações, profissões, património e brasões.
2. Criar modelo geográfico, importador, pesquisa por país/região/localidade, geração procedural e testes em Portugal e Inglaterra; depois expandir globalmente.
3. Separar entidades geográficas, jurisdições e regimes; mapas e títulos dinâmicos.
4. Diplomacia, territórios, governos e guerras; simulação mundial agregada.
5. Remover limite de 1800 com regras específicas por era; indústria, empresas e economia.
6. Repúblicas, eleições, partidos, governo nacional e federações.
7. Era moderna, tecnologia e organizações mundiais; unificação e eventual expansão espacial.
8. Testar desempenho mobile, saves, cobertura, precisão histórica, equilíbrio e evolução visual.
Nenhum código de jogo alterado por este documento. A sequência e o âmbito de implementação são propostas, sujeitos a validação.
