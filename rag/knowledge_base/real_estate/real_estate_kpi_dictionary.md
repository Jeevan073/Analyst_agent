# Real Estate KPI Dictionary

## Purpose
This dictionary provides consistent terms for real-estate analytics. It separates indicators explicitly defined by the OECD from suggested operational calculations.

## Source-grounded OECD indicators

| Indicator | Source-supported meaning |
|---|---|
| Housing rent price index | An index included in the OECD housing-prices indicator. |
| Nominal house-price index | In most cases, covers sales of newly built and existing dwellings, following RPPI manual recommendations. |
| Real house-price index | Nominal house-price index divided by the consumers' expenditure deflator in each country from the OECD National Accounts database. |
| Price-to-income ratio | Nominal house-price index divided by nominal disposable income per head; described by OECD as a measure of affordability. |
| Price-to-rent ratio | Nominal house-price index divided by housing rent price index; described by OECD as a measure of the profitability of house ownership. |

The OECD states that nominal and real house-price indices are seasonally adjusted. Price-to-income and price-to-rent ratios are indices with base year 2015.

## Suggested operational KPI formulas
These are proposed internal analytics definitions, not formulas prescribed by the uploaded OECD or RICS pages.

| KPI | Suggested calculation | Definition choices |
|---|---|---|
| Total sales value | Sum of completed transaction sale prices | Completion date, currency, excluded transaction types |
| Completed sales count | Count distinct completed transactions | Transaction ID and completion status |
| Average sale price | Total sales value / completed sales count | Same transaction population |
| Median sale price | Median of completed sale prices | Same transaction population |
| Price per area unit | Sale price / property area | Area unit and measurement convention |
| Sales value growth | (Current period value - previous period value) / previous period value * 100 | Comparable periods; previous value non-zero |
| Gross rental yield | Annual gross rent / property value * 100 | Purchase price or current value; rent basis |
| Net rental yield | (Annual rent - operating expenses) / property value * 100 | Expense categories and value basis |
| Property-level price-to-rent | Property price / annual rent | Do not confuse with OECD index ratio |
| Occupancy rate | Occupied rentable units / total rentable units * 100 | Unit availability and portfolio scope |
| Vacancy rate | Vacant rentable units / total rentable units * 100 | Same population as occupancy |
| Rent collection rate | Rent collected / rent due * 100 | Arrears, concessions, partial payments |
| Maintenance cost per unit | Maintenance expenditure / units in scope | Period and cost categories |
| Lease renewal rate | Eligible leases renewed / eligible leases reaching renewal decision * 100 | Eligibility and decision window |

## OECD dataset field guide

The supplied OECD CSV export contains 4,114 rows and 26 columns. Useful fields include:
- `REF_AREA`: reference-area code.
- `Reference area`: reference-area label.
- `FREQ`: frequency code.
- `Frequency of observation`: frequency label.
- `MEASURE`: measure code.
- `Measure`: measure label.
- `UNIT_MEASURE`: unit code.
- `Unit of measure`: unit label.
- `TIME_PERIOD`: observation period.
- `OBS_VALUE`: observation value.
- `OBS_STATUS`: observation status.
- `ADJUSTMENT`: adjustment code.
- `Adjustment`: adjustment description.
- `DECIMALS`: decimal precision metadata.
- `BASE_PER`: base period.

Before calculating or comparing values, filter to a consistent area, measure, frequency, unit, adjustment, time period, and base period.

## Data quality and interpretation rules
1. Do not confuse an index with a currency-denominated property price.
2. Do not confuse OECD's price-to-rent index ratio with an individual property's rental yield.
3. Keep nominal and real house-price indices distinct.
4. Use comparable periods and consistent property populations.
5. Define sale completion, rental income, operating expenses, and unit availability.
6. A national or regional index does not determine the value of an individual property.
7. Label operational formulas as organisation-defined suggested calculations.
8. Valuation and property-management rules vary by jurisdiction and professional context.

## Source notes
- OECD, *Housing prices*, uploaded two-page indicator export, page 1.
- OECD, *Analytical house prices indicators*, supplied CSV export.
- RICS, *Valuation Standards*, uploaded five-page webpage export, pages 1–3.
- RICS, *Welcome to RICS*, uploaded five-page homepage export, pages 1–3.
