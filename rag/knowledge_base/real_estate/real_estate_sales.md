# Real Estate Sales Analytics

## Purpose
This document provides a foundation for analysing property sales and housing-price trends, using the supplied OECD indicator definitions and RICS valuation-topic directory.

## Source-grounded concepts

### Residential property price indices
The OECD states that, in most cases, its nominal house-price index covers sales of newly built and existing dwellings, following recommendations from the Residential Property Prices Indices (RPPI) manual.

The OECD also describes a real house-price index, derived by dividing the nominal house-price index by the consumers' expenditure deflator in each country from the OECD National Accounts database. Both nominal and real house-price indices are seasonally adjusted.

### Related indicators
The OECD housing-prices indicator also includes rent-price indices, price-to-income ratios, and price-to-rent ratios.

### RICS valuation topics
The supplied RICS directory lists residential valuations, comparable evidence in real estate valuation, bank lending valuations, valuation of development property, and valuation of individual new-build homes. The directory does not provide detailed procedures for these topics.

## Suggested sales analytics
The following are organisation-level descriptive measures, not formulas prescribed by the supplied OECD or RICS pages.

### Total sales value
`Total sales value = Sum of recorded sale prices for completed transactions in the selected period`

Define whether cancelled, pending, related-party, or non-market transactions are excluded.

### Number of completed sales
Count distinct completed transactions using a documented transaction identifier and completion-date rule.

### Average sale price
`Average sale price = Total sale value / Number of completed sales`

### Median sale price
Sort completed sale prices and select the middle value (or the average of the two middle values for an even-sized sample).

### Price per area unit
`Price per area unit = Sale price / Property area`

Only compare properties when area units and measurement conventions are consistent.

### Sales growth
`Sales value growth (%) = (Current period sales value - Previous comparable period sales value) / Previous comparable period sales value * 100`

This measure is undefined when the previous-period value is zero.

## Interpretation and cautions
- Distinguish transaction-level sale prices from national or regional price indices.
- A nominal price trend does not remove the effect of general price changes; the OECD separately provides a real house-price index.
- Define geography, property type, transaction status, time period, and currency.
- Do not treat a change in total sales value as proof that individual property prices changed; transaction volume and mix may also change.
- Do not infer an individual property's market value from a broad market index.

## Source notes
- OECD, *Housing prices*, uploaded two-page indicator export, page 1.
- RICS, *Valuation Standards*, uploaded five-page webpage export, pages 2–3.
