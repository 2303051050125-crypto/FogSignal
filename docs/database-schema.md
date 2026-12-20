# FogSignal DynamoDB Database Schema & Access Patterns

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ FOG_REPORTS : submits
    USERS ||--o{ NOTIFICATIONS : receives
    FOG_REPORTS ||--o{ RISK_ASSESSMENTS : generates

    USERS {
        string userId PK
        string email GSI
        string name
        string role
        string createdAt
        map notificationPreferences
    }
    FOG_REPORTS {
        string reportId PK
        string userId
        string status GSI
        string entityPartition GSI
        string locationKey GSI
        number latitude
        number longitude
        string visibilityRange
        string fogIntensity
        string roadCondition
        number riskScore
        string riskLevel
        string confidence
        string createdAt
    }
    RISK_ASSESSMENTS {
        string assessmentId PK
        string entityPartition GSI
        string locationKey
        number riskScore
        string riskLevel
        string confidence
        number expiresAt TTL
        string assessmentTimestamp
    }
    NOTIFICATIONS {
        string notificationId PK
        string userId GSI
        string title
        string type
        string riskLevel
        boolean isRead
        number expiresAt TTL
        string createdAt
    }
```

## Table Designs & Access Patterns

| Table | Primary Key | Secondary Indexes (GSIs) | Primary Access Patterns |
| :--- | :--- | :--- | :--- |
| `fogsignal-users` | `userId` (HASH) | `email-index` (`email`) | Login lookup by email (`Query`), profile read/update by `userId` (`GetItem`) |
| `fogsignal-reports` | `reportId` (HASH) | `status-createdAt-index` (`status`, `createdAt`)<br>`entityPartition-createdAt-index` (`entityPartition`, `createdAt`)<br>`locationKey-createdAt-index` (`locationKey`, `createdAt`) | Reverse-chronological report feeds (`ScanIndexForward=False`), status moderation filters, spatial grid queries without unbounded table scans |
| `fogsignal-risk-assessments` | `assessmentId` (HASH) | `entityPartition-timestamp-index` (`entityPartition`, `assessmentTimestamp`) | Recent AI scoring history; **30-day DynamoDB TTL** (`expiresAt`) automatically purges transient assessments |
| `fogsignal-notifications` | `notificationId` (HASH) | `userId-createdAt-index` (`userId`, `createdAt`) | User & broadcast alert feeds sorted newest-first; **14-day DynamoDB TTL** (`expiresAt`) prevents unbounded growth |

## Why These Access Patterns Scale
- Avoids full-table `Scan` operations on high-traffic map and feed reads by querying `entityPartition-createdAt-index` or `status-createdAt-index` with `Limit` and `createdAt >= cutoff`.
- Coarse spatial `locationKey` (`round(lat, 2):round(lon, 2)`) groups nearby corridor reports in ~1.1 km cells.
