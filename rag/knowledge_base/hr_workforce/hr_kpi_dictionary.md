# HR KPI Dictionary

## Purpose
This dictionary provides a consistent starting point for HR and workforce analytics. It combines concepts explicitly identified in the supplied BLS, CIPD, and ILO sources with clearly labelled suggested operational calculations.

## Source-grounded terms

| Term | Meaning supported by supplied source |
|---|---|
| Employment (JOLTS) | People on the payroll who worked during or received pay for the pay period including the 12th of the month. |
| Job opening (JOLTS) | A position open and unfilled on the last business day of the month that meets the survey's existence, start-within-30-days, and active-recruiting conditions. |
| Hire (JOLTS) | An addition to the payroll during the month. |
| Separation (JOLTS) | An employee separated from the payroll during the month. |
| Quit (JOLTS) | A voluntary separation, with retirements and transfers to other locations classified as other separations. |
| Layoff and discharge (JOLTS) | Involuntary separations initiated by the employer. |
| Other separation (JOLTS) | Includes examples such as retirement, transfer to another location, death, or employee disability. |
| Employee turnover | A CIPD topic covering employees leaving an organisation and the measurement and management of turnover. |
| Employee retention | A CIPD topic concerning keeping employees in the organisation. |
| Performance management | A CIPD concept involving expectations, motivation, skills, resources, support, accountability, objectives, ratings, reviews, feedback, learning and development, and performance-related pay. |
| Workforce planning | A CIPD-described business process aligning changing organisational needs with people strategy. |
| Hourly earnings | An employee earnings indicator included in ILOSTAT. |
| Monthly earnings | An employee earnings indicator included in ILOSTAT. |
| Median earnings | An earnings distribution measure included in ILOSTAT. |
| Gini index of earnings | An earnings distribution indicator included in ILOSTAT for hourly and monthly earnings. |
| Low pay rate | An indicator included in ILOSTAT. |
| Actual weekly hours | An hours-worked indicator included in ILOSTAT. |
| Usual weekly hours | A separate hours-worked indicator included in ILOSTAT. |

## Suggested operational KPI formulas
These are practical definitions proposed for consistent internal analytics. They are not represented as official formulas from BLS, CIPD, or ILO.

| KPI | Suggested calculation | Important definition choice |
|---|---|---|
| Turnover rate | Separations / average headcount * 100 | Which separations count; how average headcount is measured |
| Voluntary turnover rate | Voluntary separations / average headcount * 100 | Treatment of retirement and transfers |
| Cohort retention rate | Starting-cohort employees still employed at end / starting cohort * 100 | Define starting cohort and end date |
| Hire count | Count of hires in selected period | Treatment of rehires and internal transfers |
| Time to fill | Requisition fill date - defined requisition start date | Choose approval/opening date consistently |
| Time to hire | Offer acceptance date - defined candidate entry date | Choose application or other entry event |
| Cost per hire | Recruitment costs / hires | Define included internal and external costs |
| Objective completion rate | Objectives completed / objectives due * 100 | Define completion and due status |
| Review completion rate | Reviews completed / reviews due * 100 | Define eligible employees and review cycle |
| Average performance rating | Sum of valid ratings / number of valid ratings | Use a consistent scale; averaging may not always be appropriate |
| Training participation rate | Employees participating / eligible employees * 100 | Participation is not learning effectiveness |
| Vacancy rate | Open positions / (filled positions + open positions) * 100 | Define included positions |
| Workforce growth rate | (Ending headcount - starting headcount) / starting headcount * 100 | Starting headcount must be non-zero |
| Average earnings | Total included earnings / employees represented | Define pay components, population, period, and currency |
| Overtime share | Overtime hours / total actual hours worked * 100 | Define overtime and total hours consistently |

## Data quality and interpretation rules
1. Every KPI must have a documented numerator, denominator, population, date range, and inclusion/exclusion rules.
2. Do not mix employee counts, requisition counts, candidate counts, and payroll additions.
3. Distinguish voluntary quits from layoffs, discharges, and other separations.
4. Distinguish actual working hours from usual working hours.
5. Distinguish average earnings from median earnings.
6. Use consistent definitions before comparing departments, locations, or time periods.
7. Treat country-specific statistical definitions and employment rules as jurisdiction-specific.
8. A correlation between an HR metric and an outcome does not establish causation.
9. Do not infer sensitive employee characteristics or reasons for leaving from incomplete records.
10. Mark suggested operational formulas as organisation-defined rather than official source definitions.

## Source notes
- U.S. Bureau of Labor Statistics, *Job Openings and Labor Turnover Survey: Data Definitions*, pages 1–2.
- CIPD, *Employee turnover and retention*, overview page 1; detailed sections require member access in the uploaded copy.
- CIPD, *Performance management: An introduction*, overview page 1; detailed sections are not fully available in the uploaded copy.
- CIPD, *Workforce planning*, overview page 1; detailed sections are not fully available in the uploaded copy.
- International Labour Organization, ILOSTAT, *Wages and Working Time Statistics (COND)*, pages 1–2.
