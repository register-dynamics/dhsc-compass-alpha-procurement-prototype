# Atamis matching

Here we document the various ways we have examined matching Atamis data to MHRA data.

## Broad category matching

This what we are currently using in the beta app (as of 29/12/2026), which is a very broad approach to identify any Atamis contracts that fall within high level GMDN categories.
For each category under the Device Function and Anatomical Specialty to level GMDN categories (i.e. any category where either of these is a direct parent) we identified a set of keywords,
and associated contracts that contained these keywords with that category (and, in turn, with all the GMDN terms within that category). This has resulted in a large number of matches which are all
possibly reelvant to a given product, as they are within the same general category, but often is too many matches to be useful to the user. The keywords associated with each cateogry are below.

| GMDN Cateogry Code | Keywords |
| --- | --- |
| CT145 | Cardiovascular |
| CT2722 | Pulmonary |
| CT1002 | Gastro, Urological |
| CT1005 | Neurological |
| CT230 | Ophthalmic |
| CT181 | Obstetrical, Gynaecological |
| CT1001 | ENT, Ear, Nose, Throat |
| CT1006 | Orthopaedic |
| CT998 | Dental, Maxillofacial |
| CT775 | Dermatological, Cosmetic |
| CT2727 | implant |
| CT1007 | wound closure, tissue closure |
| CT1274 | surgical, instrument |
| CT366 | endoscopic |
| CT2818 | catheter, catheterisation, catheterization, cunnulation, fluid path |
| CT2724 | (collection OR preservation) AND (tissue OR fluid) |
| CT996 | anasthesia, ventelation |
| CT2816 | bypass |
| CT2817 | blood processing |
| CT999 | radiological |
| CT2726 | physiological equipment |
| CT2795 | physical examination |
| CT2811 | bariatric |
| CT2800 | sexual, contraceptive, conception |
| CT202 | laboratory AND (instruments OR equipment) |
| CT954 | in vitro |

There are a few categories where keyword matching was not used as it was not possible to identify a keyword or combination of keywords that provided an appropriate set of matches

For each category, the matching contracts were identified using the following sql Code

```sql
SELECT ContractRef FROM atamis_contracts_full
WHERE ContractName LIKE '%keyword1%'
OR ContractName LIKE '%keyword2%'
OR ShortDescription LIKE '%keyword1%'
OR ShortDescription LIKE '%keyword2%'
```

Adjust the WHERE caluse as necessary for the keyword combinations.
Each set of contract IDs was manually exported to a table and listed against the category code, and each contract match was matched against all GMDN terms in that category using the
gmdn_category_term_link table.

## Term matching

Seeing as matching by high level GMDN category yeilded a large number of matches per product, we examined ways to narrow it down.
We tested matching GMDN terms to contracts, identifying contracts that specifically mentioned a GMDN Term

```sql
SELECT a.ContractRef, g.term_code
FROM atamis_contracts_full AS a
INNER JOIN gmdn_term AS g
ON a.ContractName LIKE '%' | g.term_name | '%' OR a.ShortDescription LIKE '%' | g.term_name | '%'
```

This yeilded only 733 matches, 3% of the total number of Atamis contracts.

## Category matching
We have also examined matching Atamis categories against GMDN categories, with both partial matches and exact matches.
There are 62 categories where there is an exact match between Atamis and GMDN.

```sql
SELECT * FROM gmdn_categories AS g
INNER JOIN atamis_categories AS a ON g.name = a.CategoryName
WHERE a.CategoryName NOT IN (select * from atamis_categories_to_ignore)
```

Testing for partial matches (where either the GMDN category is contained within the name of the Atamis category or vice versa) yeilds 3253 matches.
After some filtering (excluding short categories which can easily appear within words, e.g. IT, and excluding commonly used words) we reduce the matches to 2142.
Through this method we are amtching ~20% of Atamis categories.

```sql
SELECT * FROM gmdn_categories AS g
INNER JOIN atamis_categories AS a ON g.name LIKE '%' | a.CategoryName | '%' OR a.CategoryName LIKE '%' | g.name | '%'
WHERE a.CategoryName NOT IN (select * from atamis_categories_to_ignore)
AND length(a.CategoryName) > 3 
AND length(g.name) > 3
AND g.name NOT IN ('power','active','energy','support','facilities','patient','porter','boards','holders','lint','ports','ashtrays','clinic')
AND a.CategoryName NOT IN ('power','active','energy','support','facilities','patient','porter','boards','holders','lint','ports','ashtrays','clinic')
AND g.name NOT LIKE '%vegetables%'
AND a.CategoryName NOT LIKE '%vegetables%'
```

##Flowchart
For each contract, we would follow an algorithm to try to identify matches to GMDN.
First we would try to find a GMDN term(s) contained within the contract, and if so display an exat match,
if not we proceed to category matching, and if that fails we switch to the broad keyword matching.

```mermaid
---
title: Atamis GMDN matching
---
flowchart TD
    A[Exact match] --> B{"Does Atamis contract contain GMDN term(s)?"}
    B -->|Yes| C[List contract as exact match on GMDN page]
    B -->|No| D[Category match]
    D --> E{"Does Atamis category match GMDN category?"}
    E -->|Yes| F[List contract as category match on GMDN page]
    E -->|No| G[Keyword match]
    G --> H{"Does Atamis contract contain keywords that match a high level GMDN category?"}
    H -->|Yes| I[Show contract as possible match on GMDN page]
    H -->|No| J[Do not show contract on GMDN page]
```