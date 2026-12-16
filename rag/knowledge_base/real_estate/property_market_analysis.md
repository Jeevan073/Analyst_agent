# Property Market Analysis

## Purpose
This document organizes property-market indicators using the OECD Housing Prices indicator and the supplied OECD Analytical House Prices dataset export.

## Source-grounded OECD concepts

The OECD states that its housing-prices indicator includes:
- Housing rent price indices.
- Real house price indices.
- Nominal house price indices.
- Price-to-rent ratios.
- Price-to-income ratios.

In most cases, the nominal house-price index covers sales of newly built and existing dwellings, following recommendations from the Residential Property Prices Indices (RPPI) manual.

The real house-price index is calculated as the nominal house-price index divided by the consumers' expenditure deflator in each country from the OECD National Accounts database. The OECD states that both nominal and real house-price indices are seasonally adjusted.

The price-to-income ratio is the nominal house-price index divided by nominal disposable income per head. The OECD describes it as a measure of housing affordability.

The price-to-rent ratio is the nominal house-price index divided by the housing rent price index. The OECD describes it as a measure of the profitability of house ownership.

The OECD states that the price-to-income and price-to-rent ratios are indices with base year 2015.

## Supplied dataset structure

The supplied OECD CSV export is titled "Analytical house prices indicators". It contains 4,114 rows and 26 columns. Relevant fields include:
- `REF_AREA` and `Reference area`: area/country code and name.
- `FREQ` and `Frequency of observation`: observation frequency, such as quarterly.
- `MEASURE` and `Measure`: indicator code and label.
- `UNIT_MEASURE` and `Unit of measure`: unit, such as index.
- `TIME_PERIOD`: observation period.
- `OBS_VALUE`: numeric observation value.
- `OBS_STATUS` and `Observation status`: observation status.
- `ADJUSTMENT` and `Adjustment`: adjustment information.
- `DECIMALS`: precision metadata.
- `BASE_PER`: base period.

The uploaded export includes measure labels such as Rent prices. Always inspect the measure, area, frequency, time period, unit, adjustment, and base period before interpreting a value.

## Suggested market analytics
The following are possible analytics operations, not additional OECD-defined indicators:
- Period-over-period change in an index.
- Year-over-year change, comparing equivalent periods.
- Comparison of house-price indices across selected areas.
- Comparison of rent-price indices across selected areas.
- Trend analysis over a selected time range.

For an index with comparable definitions:
`Percentage change (%) = (Current index - Previous index) / Previous index * 100`

## Interpretation and cautions
- An index value is not a property price in currency.
- Index values depend on their base period; the supplied OECD export includes `BASE_PER`.
- Do not compare observations with different measures, units, frequencies, or adjustment conventions as if they were identical.
- The OECD definition says nominal and real house-price indices are seasonally adjusted; check metadata for the specific series being analysed.
- A country-level index does not describe the value of an individual property or every local market.
- Price-to-income and price-to-rent are index ratios, not direct household affordability or rental-yield percentages.

## Source notes
- OECD, *Housing prices*, uploaded two-page indicator export, page 1.
- OECD, *Analytical house prices indicators*, supplied CSV export (4,114 rows; 26 columns).
