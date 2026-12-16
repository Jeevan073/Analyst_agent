# Recruitment Analytics

## Purpose
This document provides a foundation for analysing recruitment activity using the job-opening and hiring concepts available in the supplied BLS source.

## Source-grounded concepts

### Job openings
The U.S. Bureau of Labor Statistics (BLS) Job Openings and Labor Turnover Survey (JOLTS) defines job openings as positions that are open (not filled) on the last business day of the month.

A position is counted as an opening only when all three conditions apply:
1. A specific position exists and work is available. It may be full-time or part-time, permanent, short-term, or seasonal.
2. The job could start within 30 days, whether or not a suitable candidate is found during that time.
3. The establishment is actively recruiting workers from outside the establishment location that has the opening.

Active recruiting can include advertising, online notices, accepting applications, interviewing candidates, contacting employment agencies, networking, and attending job fairs or employment offices.

JOLTS excludes, among other cases, positions open only to internal transfers or promotions, positions with start dates more than 30 days away, and positions for which a person has been hired but has not yet reported to work.

### Hires
JOLTS defines hires as all additions to the payroll during the month. The definition includes newly hired and rehired employees, full-time and part-time workers, permanent and temporary workers, and some transfers from other locations. It excludes transfers or promotions within the sampled establishment.

These are U.S. survey definitions. They describe the BLS statistical measure and are not a complete recruitment-process framework.

## Suggested operational recruitment metrics
The uploaded BLS definitions do not prescribe the following organisation-level recruitment formulas. They are suggested calculations for an analytics application.

### Number of hires
Count employee records whose hire date falls within the selected period, using a documented rule for rehires and internal transfers.

### Open requisition count
Count distinct requisitions that meet the organisation's chosen definition of active/open requisition on the reporting date.

### Time to fill
`Time to fill = Requisition fill date - Requisition approval or opening date`

Choose and document the start event. Organisations use different conventions, so comparisons require a consistent definition.

### Time to hire
`Time to hire = Offer acceptance date - Candidate application or entry date`

Define the candidate-entry event consistently.

### Cost per hire
`Cost per hire = Total recruitment costs for period / Number of hires in period`

Document which internal and external costs are included. Avoid comparing results when cost categories differ.

### Hiring conversion rate
`Stage conversion rate (%) = Candidates advancing to next stage / Candidates entering current stage * 100`

Use consistent candidate cohorts and stage definitions.

## Interpretation and cautions
- A JOLTS job opening is not simply any vacancy recorded in an internal HR system; it has specific timing and active-recruiting conditions.
- Hires are payroll additions, not necessarily the same as accepted offers.
- A requisition, a candidate, an accepted offer, and a payroll hire are different units of analysis.
- Segment recruitment metrics by role, department, location, and period where data quality permits.
- The supplied BLS source does not provide cost-per-hire or time-to-fill formulas; those above are proposed operational measures.

## Source notes
- U.S. Bureau of Labor Statistics, *Job Openings and Labor Turnover Survey: Data Definitions*, pages 1–2.
