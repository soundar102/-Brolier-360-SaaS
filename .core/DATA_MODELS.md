# Data Models & Core Functions

## Data Models Changes Log
*Note: Each time the data models change, append the change in this section with a timestamp. NEVER overwrite historical models.*

### [2026-06-22 10:00:00] Initial Brolier 360 Models (FastAPI/SQLAlchemy)

### [2026-07-04 21:52:48] High-Performance Indexes & Cascading Deletes
- Added B-Tree indexes (`index=True`) to critical fields across models to eliminate full-table scans during Meta webhook lookups and API filtering:
  - `CampaignMember`: `wa_message_id`, `delivery_status`, `read_status`
  - `Campaign`: `status`
  - `Member`: `status`, `membership_type`
  - `ChatMessage`: `status`, `direction`, `message_type`
  - `Template`: `status`, `category`
- Implemented database-level data integrity by adding `ondelete="CASCADE"` to foreign keys (`member_id`, `campaign_id`) in junction and history tables, preventing orphan records when parent entities are deleted.

## Database Operations (SQLAlchemy)
All database interactions are handled via SQLAlchemy ORM.

### Key Components
- `app/core/database.py`: Contains the `SessionLocal` sessionmaker and the `Base` declarative class.
- `app/models/`: Directory containing all SQLAlchemy models.

### Common Operations
- **Querying**: `db.query(Model).filter(...)`
- **Inserting**: `db.add(instance)`, followed by `db.commit()` and `db.refresh(instance)`
- **Updating**: Modify the instance and `db.commit()`
- **Deleting**: `db.delete(instance)` followed by `db.commit()`

## Module Data Models

### 1. User & Auth (`app/models/user.py`)
- **User**: Admin profiles and authentication data.

### 2. Members (`app/models/member.py`)
- **Member**: Manages customer contact records, phone numbers, and WhatsApp opt-in status.

### 3. Campaigns (`app/models/campaign.py`)
- **Campaign**: Manages bulk messaging campaigns and scheduling.
- **CampaignMember**: Association table tracking the delivery status (sent, delivered, read, failed) of a specific message to a specific member.

### 4. Templates & Media (`app/models/template.py`, `app/models/media.py`)
- **Template**: Approved WhatsApp template messages synced from Meta.
- **Media**: Uploaded media files mapped to Meta Media IDs for attaching to template messages.

## External APIs
- **Meta Graph API**: Interacted with via `app/services/meta_api.py` for dispatching messages, checking status, and managing media.

### [2026-07-09 16:00:18] Multi-Tenant SaaS Architecture (Supabase / Next.js)

The architecture has fully migrated from single-tenant Python/FastAPI to a Next.js/Supabase multi-tenant SaaS model.

## Core Supabase Data Models

### 1. Authentication & Accounts
- `auth.users`: Global Supabase authentication (stores email & hashed password).
- `accounts`: Represents a single company/tenant in the SaaS.
- `account_members`: Association table mapping `auth.users` to `accounts` with roles (`owner`, `admin`, `member`). Enforces Row Level Security (RLS) tenant isolation.

### 2. CRM (Contacts)
- `contacts`: Central repository for all WhatsApp leads/customers, strictly scoped by `account_id`. Replaces legacy `members` table.
- `custom_fields` & `contact_custom_fields`: Replaces hardcoded demographic columns, allowing each tenant to define dynamic CRM fields.

### 3. Messaging Engine
- `chat_messages`: Stores all inbound/outbound threaded conversation data. Scoped by `account_id` and `contact_id`. Replaces raw media URLs by linking to Supabase `chat-media` storage bucket.
- `message_templates`: Stores Meta-approved templates synced globally via Graph API.
- `broadcasts` & `broadcast_recipients`: Replaces legacy `campaigns`. Uses incremental Postgres triggers to automatically update batch status counts securely at the database level.
- `whatsapp_config`: Connects a tenant's `account_id` to their assigned WhatsApp Phone Number ID (WABA). Note: The `verify_token` and `pin` have been deprecated in favor of a secure global SaaS environment variable (`META_WEBHOOK_VERIFY_TOKEN`).
