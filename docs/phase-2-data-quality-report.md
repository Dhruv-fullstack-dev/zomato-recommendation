# Data Quality Report

**Pipeline Version:** 2.0.0  
**Generated At:** 2026-06-05T13:33:09.259Z  
**Source File:** `/Users/dhruvgupta/Desktop/PC/zomato-recommendation/src/ingestion/fixtures/sample-dataset.json`

## Record Counts

| Metric                      | Count     |
| --------------------------- | --------- |
| Total records loaded        | 6         |
| Valid records               | 5 (83.3%) |
| Invalid records             | 1 (16.7%) |
| Duplicate records removed   | 1         |
| Records after deduplication | 4         |

## Field Completeness

| Field    | Missing | Coverage |
| -------- | ------- | -------- |
| Rating   | 1       | 75.0%    |
| Cost     | 0       | 100.0%   |
| Cuisines | 0       | 100.0%   |

**Average Rating:** 4.13

## Rating Distribution

| Range   | Count | %   |
| ------- | ----- | --- |
| 1.0–1.9 | 0     | 0%  |
| 2.0–2.9 | 0     | 0%  |
| 3.0–3.5 | 0     | 0%  |
| 3.6–4.0 | 1     | 25% |
| 4.1–4.5 | 2     | 50% |
| 4.6–5.0 | 0     | 0%  |
| unrated | 1     | 25% |

## Top 10 Locations

| Location     | Count |
| ------------ | ----- |
| indiranagar  | 2     |
| banashankari | 1     |
| koramangala  | 1     |

## Top 10 Cuisines

| Cuisine      | Count |
| ------------ | ----- |
| north indian | 3     |
| south indian | 2     |
| mughlai      | 1     |
| chinese      | 1     |
| seafood      | 1     |
| continental  | 1     |
| beverages    | 1     |
| biryani      | 1     |

## Sample Validation Errors (first 20)

| Row | Errors                  |
| --- | ----------------------- |
| 5   | name: Field is required |
