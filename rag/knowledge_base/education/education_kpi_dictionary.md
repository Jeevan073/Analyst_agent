# Education KPI Dictionary

## Purpose

A reference for common education analytics terms. Definitions explicitly
attributed to the uploaded sources are separated from suggested
operational calculations.

## Source-defined concepts and indicators

  -----------------------------------------------------------------------
  Term                    Meaning supported by    Source
                          the uploaded sources    
  ----------------------- ----------------------- -----------------------
  Education access,       Understanding how       OECD, page 1
  participation and       learners progress from  
  progression             early childhood to      
                          adult education is      
                          important for education 
                          policy.                 

  Student performance     PISA helps policymakers OECD, page 1
  (PISA)                  identify trends and     
                          strengths in student    
                          performance.            

  Education evaluation    Assessment measures are OECD, page 1
  and quality assurance   used to address         
                          education quality and   
                          equity.                 

  Minimum proficiency in  UIS highlights          UNESCO UIS, page 1
  reading                 measurement of what     
                          children know,          
                          including minimum       
                          proficiency in reading. 

  Out-of-school rate for  Identified by UIS as    UNESCO UIS, page 2
  primary-school-age      SDG 4 benchmark         
  children                indicator 4.1.4.        

  Foundational learning   The World Bank          World Bank, page 6
                          highlights basic        
                          literacy and numeracy   
                          as essential            
                          foundational skills.    

  Condition of Education  NCES annual report      NCES, page 1
                          summarizing             
                          developments and trends 
                          in the U.S. education   
                          system, with 50         
                          indicators spanning     
                          prekindergarten through 
                          postsecondary           
                          education, labor-force  
                          outcomes and            
                          international           
                          comparisons.            
  -----------------------------------------------------------------------

## Suggested operational KPIs

The following are common calculation patterns proposed for analytics
datasets. They are **not presented as official formulas by the uploaded
overview pages**. Use the relevant statistical authority's methodology
when available.

  -----------------------------------------------------------------------
  KPI                     Suggested calculation   Required data
  ----------------------- ----------------------- -----------------------
  Enrollment count        Count of enrolled       Learner records and
                          learners                enrollment status

  Admission rate          Admitted applicants /   Applicant and admission
                          total applicants × 100  status

  Attendance rate         Attended sessions /     Attendance and
                          scheduled sessions ×    timetable records
                          100                     

  Absence rate            Missed sessions /       Attendance and
                          scheduled sessions ×    timetable records
                          100                     

  Dropout rate            Dropouts / defined      Cohort, dropout
                          cohort denominator ×    classification and
                          100                     period

  Completion rate         Completers / defined    Cohort and completion
                          cohort denominator ×    status
                          100                     

  Proficiency rate        Learners meeting stated Assessment result and
                          proficiency / learners  threshold
                          assessed × 100          

  Average assessment      Sum of valid scores /   Assessment scores and
  score                   number of valid scores  assessment metadata

  Student-teacher ratio   Student count / teacher Aligned student and
                          count                   teacher counts

  Teacher training        Teachers participating  Training participation
  participation           / eligible teachers ×   and eligible workforce
                          100                     
  -----------------------------------------------------------------------

## Required metadata for reliable KPIs

Every reported KPI should identify: - Definition and calculation
method. - Numerator and denominator, where applicable. - Population and
cohort. - Education level and subject, where relevant. - Geography and
reporting period. - Data source and release date. - Missing-data and
exclusion rules.

## Interpretation safeguards

-   Do not mix out-of-school, absenteeism and dropout indicators.
-   Do not compare PISA and NAEP scores as if they share a common scale.
-   Do not infer learning from enrollment or attendance alone.
-   Ratios require aligned population definitions and time periods.
-   A percentage without its denominator and cohort definition is
    incomplete.

## Source references

-   UNESCO Institute for Statistics, *Data for the Sustainable
    Development Goals* (uploaded PDF, pages 1--2).
-   World Bank Group, *Education and Skills* (uploaded PDF, pages 4--6,
    8 and 22).
-   OECD, *Education and skills* (uploaded PDF, pages 1--2).
-   National Center for Education Statistics, homepage (uploaded PDF,
    pages 1--2).
