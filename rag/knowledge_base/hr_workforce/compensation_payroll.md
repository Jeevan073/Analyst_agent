# Compensation and Payroll Analytics

## Purpose
This document organizes wage, earnings, minimum-wage, low-pay, pay-distribution, and working-time concepts using the supplied International Labour Organization (ILO) statistical source.

## Source-grounded concepts

### ILOSTAT Wages and Working Time Statistics (COND)
The ILOSTAT Wages and Working Time Statistics database includes indicators on:
- Hourly and monthly earnings.
- Statutory minimum wages.
- Low pay and employees earning low pay.
- Gender pay gap.
- Actual weekly hours of employees.

The database catalogue also identifies measures such as:
- Average hourly earnings of employees.
- Median hourly earnings of employees.
- Gini index of hourly earnings of employees.
- Average monthly earnings of employees.
- Median monthly earnings of employees.
- Gini index of monthly earnings of employees.
- Monthly minimum wage.
- Low pay rate.
- Average weekly hours actually worked per employee.
- Average weekly hours usually worked per employee.

These indicators concern working conditions and paid work/employment relationships.

## Concepts for analytics

### Average earnings
An average describes the arithmetic mean of the earnings observations included in a dataset. The population, period, currency, and earnings definition must be specified.

### Median earnings
The median is the middle value after earnings observations are ordered. It is less affected by very high or very low observations than the arithmetic mean.

### Earnings inequality
The ILOSTAT catalogue includes Gini indices for hourly and monthly employee earnings. A Gini index is a distributional indicator; interpret it using the relevant dataset's methodology and scale.

### Minimum wages and low pay
ILOSTAT includes monthly minimum-wage and low-pay indicators. Minimum-wage rules vary by jurisdiction and may vary by worker category. Do not infer legal compliance from a generic dataset without checking the applicable local rules and coverage.

### Working time
The database distinguishes actual weekly hours from usual weekly hours. These are different concepts and should not be treated as interchangeable.

## Suggested organisation-level payroll metrics
The supplied ILOSTAT page lists statistical indicators but does not prescribe the internal payroll formulas below. These are suggested calculations.

### Total payroll
`Total payroll = Sum of included employee pay amounts during period`

Define whether the measure includes base pay, overtime, bonuses, allowances, employer contributions, or benefits.

### Average employee earnings
`Average earnings = Total included earnings / Number of employees represented`

Ensure numerator and denominator refer to the same employee population and period.

### Overtime share
`Overtime share (%) = Overtime hours / Total actual hours worked * 100`

Use consistent hour definitions and reporting periods.

### Gender pay comparison
Compare like-for-like earnings populations and disclose whether the analysis is adjusted or unadjusted. The ILO source identifies gender pay gap as an indicator but the supplied overview does not provide a calculation method.

## Interpretation and cautions
- State whether earnings are hourly or monthly, average or median, and nominal or purchasing-power-adjusted where relevant.
- Do not compare currencies or countries without considering exchange rates, purchasing power, coverage, and statistical definitions.
- Actual hours worked and usual hours worked are distinct indicators.
- Do not assume that an observed pay difference proves discrimination or explains its cause.
- Treat legal minimum-wage compliance as jurisdiction-specific and seek the relevant official legal source.

## Source notes
- International Labour Organization, ILOSTAT, *Wages and Working Time Statistics (COND)*, uploaded seven-page database overview. The indicator catalogue is shown on page 2; the database overview is on page 1.
