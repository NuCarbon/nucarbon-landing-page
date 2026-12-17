# Fatores de emissão da calculadora

Fonte e cálculo de cada fator em `src/lib/calculator/coefficients.ts`. Os fatores são decisões de
produto: ao mudar um valor, atualize este documento. A página de metodologia da calculadora lê os
valores direto do código, então ela se atualiza sozinha.

## Alimentação

As dietas com carne somam a dieta vegetariana (0,8 tCO₂e/ano) às emissões da carne consumida:

```
tCO₂e/ano = 0,8 + 12 meses × Σ (kg por mês × kgCO₂e por kg) / 1000
```

| Dieta    | Carne por pessoa por mês                     | Cálculo                                              | tCO₂e/ano |
| -------- | -------------------------------------------- | ---------------------------------------------------- | --------- |
| Moderada | 3,1 kg bovina + 3,8 kg frango + 1,6 kg suína | 0,8 + 12 × (3,1 × 55 + 3,8 × 3,9 + 1,6 × 4,6) / 1000 | 3,11      |
| Alta     | 10 kg bovina                                 | 0,8 + 12 × 10 × 55 / 1000                            | 7,4       |

As quantidades foram definidas pela equipe de produto. As da dieta moderada ficam próximas do
consumo médio brasileiro por pessoa (cerca de 37 kg de carne bovina, 46 kg de frango e 19 kg de
carne suína por ano).

### Fatores por tipo de carne

Em kgCO₂e por kg de carne desossada, como comprada. **Nenhum inclui desmatamento.**

| Carne  | Fator | Origem                                                                                                                                         |
| ------ | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Bovina | 55    | Cardoso et al. (Embrapa), _Agricultural Systems_, 2016. Cenário mais próximo da média brasileira: 40,9 por kg de carcaça ÷ 0,75 de rendimento. |
| Frango | 3,9   | Garzillo et al. (USP/NUPENS), 2019, frango cru. Não encontramos um estudo brasileiro com o valor por kg de carne.                              |
| Suína  | 4,6   | Savian et al., _Int. J. of Life Cycle Assessment_, 2023: 2,22 por kg de peso vivo, convertido. Garzillo et al. 2019 dá o mesmo valor.          |

Rendimento de carne desossada (FAO GLEAM 2.0, tabela 9.1): 0,75 da carcaça para bovinos e frango,
0,65 para suínos.

Fontes:

- Cardoso et al. 2016: https://eprints.nwisrl.ars.usda.gov/id/eprint/1679/1/1634.pdf
- Garzillo et al. 2019 (USP/NUPENS):
  https://www.livrosabertos.sibi.usp.br/portaldelivrosUSP/catalog/download/393/345/1602
- Savian et al. 2023: https://link.springer.com/content/pdf/10.1007/s11367-023-02223-4.pdf
- FAO GLEAM 2.0: https://www.fao.org/fileadmin/user_upload/gleam/docs/GLEAM_2.0_Model_description.pdf

### Limitações

- **Desmatamento.** Não encontramos um valor médio brasileiro de carne bovina que inclua mudança no
  uso da terra. Carne de áreas recém-desmatadas da Amazônia passa de 700 kgCO₂e por kg de carcaça
  (Cederberg et al., _Environmental Science & Technology_, 2011). Para comparação, a média global do
  Our World in Data (Poore e Nemecek, 2018), que inclui uso da terra, é 99,5 para carne bovina, 9,9
  para frango e 12,3 para carne suína.
- **Frango** é o fator menos sólido: vem de uma tabela que reúne sobretudo estudos internacionais.
- **Ordem de grandeza.** Só a carne bovina da dieta moderada (2,0 t/ano) já supera a pegada média
  da dieta brasileira inteira em Garzillo et al. 2021 (cerca de 1,6 t/ano).

## Energia

Cada faixa usa um consumo mensal fixo multiplicado pelo fator médio da rede elétrica nacional:

```
tCO₂e/ano = kWh por mês × 12 meses × 0,0461 kgCO₂e/kWh / 1000
```

| Faixa | Texto da opção               | kWh por mês | tCO₂e/ano |
| ----- | ---------------------------- | ----------- | --------- |
| Baixo | Até 150 kWh por mês.         | 150         | 0,083     |
| Médio | Entre 150 e 300 kWh por mês. | 300         | 0,166     |
| Alto  | Mais de 300 kWh por mês.     | 450         | 0,249     |

Baixo e Médio usam o limite superior da faixa, e Alto usa 300 + 150 kWh.

**Fator: 0,0461 tCO₂/MWh** (igual a kgCO₂/kWh), a média anual de 2025 do fator de emissão do
Sistema Interligado Nacional (SIN) para inventários, publicado pelo MCTI:
https://www.gov.br/mcti/pt-br/acompanhe-o-mcti/sirene/dados-e-ferramentas/fatores-de-emissao
(planilha "Inventários Corporativos", `Inventario_2026_jannov.xlsx`, que traz a série desde 2006).

O fator muda bastante de um ano para outro, conforme o uso de termelétricas:

| Ano      | 2021   | 2022   | 2023   | 2024   | 2025   |
| -------- | ------ | ------ | ------ | ------ | ------ |
| tCO₂/MWh | 0,1263 | 0,0426 | 0,0385 | 0,0545 | 0,0461 |

Atualize `GRID_KG_CO2E_PER_KWH` quando o MCTI publicar a média anual de 2026. O fator cobre só a
geração (sem perdas de transmissão) e não considera geração própria, como painéis solares.

## Fatores sem fonte registrada

Os demais valores ainda não têm fonte documentada: vegana (0,5), vegetariana (0,8) e flexitariana
(1,2), além de moradia, transporte, resíduos e a absorção por árvore (0,15 t/ano, ver
_Known open items_ no `AGENTS.md`). `docs/benchmark-calculadoras.md` compara alguns deles com
outras calculadoras.
