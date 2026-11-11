# Benchmark de calculadoras de pegada de carbono

Levantamento feito em 29/10/2026 a partir do código-fonte (JavaScript) de cada página.

| Calculadora                | URL                                                               | Onde está a lógica                                         |
| -------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------- |
| G1                         | especiais.g1.globo.com/meio-ambiente/calculadora-emissoes-carbono | `bundle.app.js` (fatores em JSON embutido)                 |
| SOS Mata Atlântica (SOSMA) | sosma.org.br/calcule-sua-emissao-de-co2                           | componente Vue `CO2Calculator` em `app-frontend-*.js`      |
| Iniciativa Verde (IV)      | iniciativaverde.org.br/calculadora                                | `assets/js/calculator.js` + valores nos `<option>` do HTML |

## 1. Visão geral

|                                   | G1                                                | SOSMA                                              | Iniciativa Verde                                              | Nucarbon (hoje)                                     |
| --------------------------------- | ------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| Categorias                        | Uso da terra (dieta), energia/indústria, resíduos | Energia elétrica, gás, transporte terrestre, aéreo | Energia elétrica, gás, transporte individual, coletivo, aéreo | Transporte, moradia, energia, alimentação, resíduos |
| Tipo de entrada                   | Quantidades (kg, L, kWh, voos)                    | Quantidades (kWh, kg, km, viagens)                 | Quantidades (kWh, m³, km, rota de voo)                        | Opções categóricas + distância semanal              |
| Alimentação                       | Sim, por alimento                                 | Não                                                | Não                                                           | Sim, por perfil de dieta                            |
| Resíduos                          | Sim (reciclagem/compostagem)                      | Não                                                | Não                                                           | Sim                                                 |
| Parcela "coletiva" fixa           | Sim, ~4 t/ano (agricultura, indústria, cargas…)   | Não                                                | Não                                                           | Não                                                 |
| Regionalização                    | Por UF + renda per capita                         | Não                                                | Não                                                           | Não                                                 |
| Divisão por moradores/passageiros | Sim                                               | Não                                                | Não (só no voo)                                               | Multiplicador por perfil (família ×3)               |
| Compensação                       | Não oferece                                       | 1 muda = 163 kg CO₂; R$ 22,90/muda                 | 391 tCO₂/ha, 1 árvore/6 m² (~235 kg); R$ 20/árvore            | 0,15 t/árvore/ano                                   |

## 2. Fatores de emissão por variável (kg CO₂e)

| Variável              | G1                                                                            | SOSMA                              | Iniciativa Verde                                                                                                   | Nucarbon                      |
| --------------------- | ----------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| Eletricidade          | 0,0853 /kWh                                                                   | 0,0545 /kWh                        | 0,075 /kWh                                                                                                         | faixa: 0,2 / 0,55 / 1,3 t/ano |
| GLP (botijão)         | 38,0 /botijão (13 kg)                                                         | 2,939 /kg                          | 2,938 /**botijão** ⚠️                                                                                              | —                             |
| Gás encanado          | 2,067 /m³                                                                     | 2,073 /m³                          | 2,067 /m³                                                                                                          | —                             |
| Carro gasolina        | 1,626 /L                                                                      | 0,116 /km (todos os portes)        | 0,128 / 0,169 / 0,247 /km (por motor)                                                                              | 0,24 /km                      |
| Carro etanol          | 0 (biogênico)                                                                 | 0,005 /km                          | 0,0014–0,0029 /km                                                                                                  | 0,16 /km                      |
| Diesel                | 2,336 /L                                                                      | carro 0,207 /km                    | 0,224 /km (motor > 2.0)                                                                                            | —                             |
| GNV                   | 2,067 /m³                                                                     | 0,181 /km                          | 0,137–0,235 /km                                                                                                    | —                             |
| Moto                  | —                                                                             | 0,030 /km                          | 0,060–0,094 /km (gasolina)                                                                                         | 0,10 /km                      |
| Elétrico/híbrido      | —                                                                             | híbrido 0,104; plug-in 0,078 /km   | elétrico 0,0077–0,0144 /km por modelo; híbrido = fator do combustível ÷ km/L                                       | elétrico 0,05 /km             |
| Ônibus                | fixo por UF (SP 92 kg/ano)                                                    | urbano 1,08; rodovia 0,67 /km ⚠️   | municipal 0,088; viagem 0,025 /km                                                                                  | público 0,06 /km              |
| Metrô/trem/táxi/balsa | —                                                                             | —                                  | 0,004 / 0,0105 / 0,138 / 0,019–0,130 /km                                                                           | —                             |
| Voo nacional          | 106 /viagem ida e volta                                                       | 1.600 km × 0,1097 = 176 /viagem    | distância real da rota × passageiros × (1 ou 2) × fator por faixa: ≤500 km 0,145; ≤3.700 km 0,079; acima 0,103 /km | —                             |
| Voo internacional     | 606 /viagem                                                                   | 20.000 km × 0,1542 = 3.084 /viagem | mesma regra                                                                                                        | —                             |
| Carne bovina          | 152 /kg                                                                       | —                                  | —                                                                                                                  | dieta: 0,5–2,7 t/ano          |
| Outros alimentos      | frango 0,64; porco 5,2; leite 1,7 /L; ovo 0,06 /un; arroz 1,5; feijão 0,9 /kg | —                                  | —                                                                                                                  | (incluído na dieta)           |
| Resíduos              | sólidos/doméstico/industrial por UF; reciclar −29; compostar −4               | —                                  | —                                                                                                                  | 0,1 / 0,25 / 0,45 t/ano       |
| Árvores plantadas     | −13,4 /árvore/ano                                                             | —                                  | —                                                                                                                  | —                             |

## 3. Cenário de teste (t CO₂e/ano)

Uma pessoa: 150 kWh/mês, 1 botijão a cada 2 meses, carro a gasolina 1.0 rodando 800 km/mês
(≈ 80 L a 10 km/L), 1 voo nacional ida e volta de ~800 km por trecho.

| Item         | G1                             | SOSMA | IV          | Nucarbon          |
| ------------ | ------------------------------ | ----- | ----------- | ----------------- |
| Eletricidade | 0,15 → **0** ⚠️                | 0,10  | 0,14        | categórico        |
| GLP          | 0,23 → **0** ⚠️                | 0,23  | **0,02** ⚠️ | —                 |
| Carro        | 1,56 (+0,12 em "uso da terra") | 1,11  | 1,23        | **2,30**          |
| Voo          | 0,11                           | 0,18  | 0,13        | não mede          |
| **Subtotal** | 1,79 (+ ~4,1 de parcela fixa)  | 1,62  | 1,52        | 2,30 + categorias |

## 4. Problemas encontrados

**G1**

- Eletricidade, botijão e gás encanado são **multiplicados** entre si em vez de somados, então a
  energia da casa sai ≈ 0, e exatamente 0 se qualquer um deles for 0.
- Resíduos sólidos entram **duas vezes**, e quem não recicla nem composta ainda soma as parcelas de
  reciclagem e compostagem.
- Se nenhuma faixa de renda for marcada, o fator de renda vira 0 e zera a maior parte da parcela
  fixa.
- Árvores plantadas em 10 anos são abatidas integralmente todos os anos.

**SOS Mata Atlântica**

- O ônibus usa a emissão do **veículo** (1,08 kg/km), não a do passageiro: 100 km/mês de ônibus
  dão 1,3 t/ano, mais do que um carro.
- Pequeno, médio e grande a gasolina têm o mesmo fator (0,116).
- Os voos usam distância padrão (1.600 km nacional; 20.000 km internacional, valor alto).

**Iniciativa Verde**

- O GLP em "botijões/mês" usa o fator por kg (2,938): subestima cerca de 13 vezes (um botijão de
  13 kg ≈ 38 kg CO₂).
- As opções "em R$" de eletricidade e gás existem no código, mas não aparecem na página.

## 5. Implicações para a Nucarbon

- **Transporte**: nosso fator de carro a gasolina (0,24 kg/km) é cerca de 2 vezes o das outras
  calculadoras (0,116–0,128). O de etanol (0,16) também destoa: as outras tratam o etanol como
  quase neutro (0–0,005).
- **Voos**: as três calculadoras medem voos, e a Nucarbon não. Um voo internacional pode ser a
  maior parcela da pegada.
- **Energia**: as três pedem kWh/mês, e a Nucarbon usa faixas. Os fatores de rede variam de 0,055
  a 0,085 kg/kWh.
- **Árvores**: nossa absorção (0,15 t/árvore/ano) é próxima dos valores _totais_ por muda das
  outras (0,16–0,24 t), não de valores anuais. Isso reforça o item aberto sobre `treeAbsorption`.
- **Diferenciais**: alimentação e resíduos só aparecem no G1, que tem erros de implementação.
  Uma versão quantitativa e correta dessas categorias seria um diferencial.
