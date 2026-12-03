# Chicago Food Safety Inspection Dashboard

## Dataset

I used the Chicago Food Inspections dataset from the City of Chicago's Data Portal.

Source: https://data.cityofchicago.org/d/4ijn-s7e5

Each row represents one food safety inspection, not one individual business. The dataset contains 318,244 inspection records.

## Data Option

I chose Option B because I had already uploaded my compressed Parquet file to Hugging Face in a previous assignment. Using a public URL allows the dashboard to access the data directly without including a large data file in my project folder.

## Dashboard Menus

- **Risk Level:** How do inspection results differ across risk levels?
- **Facility Type:** Which types of food establishments have higher failure rates?
- **Inspection Date:** How have inspection results changed over time?
- **ZIP Code:** How do food safety inspection results vary by location?

All four menus allow users to filter the dashboard and explore the data.

The Risk Level, Facility Type, and ZIP Code menus use suggest queries. The Inspection Date menu uses Malloyyo's built-in date picker, which does not support suggest queries.

## What the AI Got Wrong

The AI initially thought that avoiding the violations text column would reduce the amount of data downloaded by the browser. However, during browser testing, it found that Malloyyo still downloaded the entire 49 MB Parquet file. This explained why the dashboard took longer to load the first time. I learned that reducing the number of columns used in a query does not necessarily reduce the initial download size.

## Live Dashboard

https://susie0718.github.io/malloy-assignment5/overview.html
