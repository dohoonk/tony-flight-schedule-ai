# Authentication System Analysis

## ✅ What's Currently Implemented

### Backend
1. **JWT Authentication Middleware** (`backend/src/api/middleware/auth.ts`)
   - ✅ `authenticate` - Validates JWT tokens
   - ✅ `optionalAuthenticate` - Optional auth for public endpoints
   - ✅ `requireRole` - Role-based access control (student, instructor, admin)
   - ✅ `generateToken` - Utility to create JWT tokens
   - ✅ Token validation with expiration handling
   - ✅ Error handling for invalid/expired tokens

2. **API Route Protection**
   - ✅ All flight routes protected with `authenticate`
   - ✅ Role-based restrictions on create/update/delete operations
   - ✅ Analytics routes restricted to admin/instructor roles

3. **Token Generation Scripts**
   - ✅ `generate-token-for-user.ts` - Generate tokens for database users
   - ✅ `test-auth.ts` - Test authentication middleware
   - ✅ Scripts use actual database user IDs

### Frontend
1. **API Client** (`frontend/src/services/api/client.ts`)
   - ✅ Token storage in localStorage
   - ✅ Automatic token injection in API requests
   - ✅ Token loading on app initialization
   - ✅ Token clearing on 401 errors
   - ✅ Authentication state checking

2. **Auth Screen** (`frontend/src/components/AuthScreen.tsx`)
   - ✅ Manual token entry form
   - ✅ Token visibility toggle
   - ✅ Error handling
   - ✅ Loading states

3. **Route Protection**
   - ✅ Dashboard checks authentication
   - ✅ Analytics page checks authentication
   - ✅ Shows AuthScreen when not authenticated

### Database Schema
- ✅ `Student` model with email (unique)
- ✅ `Instructor` model with email (unique)
- ❌ **No unified User model** - Students and Instructors are separate entities
- ❌ **No password fields** - No password storage
- ❌ **No authentication-related fields** (password hash, email verified, etc.)

---

## ❌ What's Missing for Full Authentication

### 1. User Management & Database Schema
**Priority: HIGH**

- [ ] Create unified `User` model OR add authentication fields to Student/Instructor
- [ ] Add password hash field (using bcrypt)
- [ ] Add email verification fields
- [ ] Add password reset token fields
- [ ] Add last login timestamp
- [ ] Add account status (active, suspended, etc.)
- [ ] Migration to add authentication fields

**Decision Needed:**
- Option A: Create separate `User` model that references Student/Instructor
- Option B: Add auth fields directly to Student/Instructor models
- Option C: Create unified User model that can be Student, Instructor, or Admin

### 2. Authentication API Endpoints
**Priority: HIGH**

- [ ] `POST /api/auth/register` - User registration
- [ ] `POST /api/auth/login` - User login (email + password → JWT)
- [ ] `POST /api/auth/logout` - Logout (token invalidation)
- [ ] `POST /api/auth/refresh` - Refresh JWT token
- [ ] `GET /api/auth/me` - Get current user info
- [ ] `POST /api/auth/forgot-password` - Request password reset
- [ ] `POST /api/auth/reset-password` - Reset password with token
- [ ] `POST /api/auth/change-password` - Change password (authenticated)
- [ ] `POST /api/auth/verify-email` - Verify email address

### 3. Password Management
**Priority: HIGH**

- [ ] Install bcrypt library
- [ ] Password hashing service
- [ ] Password validation (strength requirements)
- [ ] Password reset token generation
- [ ] Password reset token expiration
- [ ] Secure password comparison

### 4. Frontend Authentication Flow
**Priority: HIGH**

- [ ] Login page with email/password form
- [ ] Registration page with form validation
- [ ] Forgot password page
- [ ] Reset password page
- [ ] User profile page (view/edit profile)
- [ ] Change password form
- [ ] Logout functionality
- [ ] "Remember me" checkbox
- [ ] Auto-login on app load (if token valid)

### 5. Security Enhancements
**Priority: MEDIUM**

- [ ] Rate limiting on login/register endpoints
- [ ] Account lockout after failed attempts
- [ ] CSRF protection
- [ ] Secure password reset flow (email-based)
- [ ] Email verification flow
- [ ] Session management (optional, if moving away from stateless JWT)

### 6. User Experience
**Priority: MEDIUM**

- [ ] Better error messages
- [ ] Loading states during auth operations
- [ ] Success notifications
- [ ] Redirect after login
- [ ] Protected route handling
- [ ] "Remember me" functionality
- [ ] Auto-refresh tokens before expiration

### 7. Admin Features
**Priority: LOW**

- [ ] Admin user management interface
- [ ] User role management
- [ ] Account suspension/activation
- [ ] View all users
- [ ] Reset user passwords (admin)

---

## Recommended Implementation Order

### Phase 1: Core Authentication (Essential)
1. **Database Schema Updates**
   - Add password hash fields to Student/Instructor OR create User model
   - Run migration

2. **Backend Auth Endpoints**
   - Install bcrypt
   - Create password hashing service
   - Implement `/api/auth/login` endpoint
   - Implement `/api/auth/register` endpoint
   - Implement `/api/auth/me` endpoint

3. **Frontend Login Flow**
   - Create Login page component
   - Update AuthScreen or replace with Login
   - Connect to login API
   - Handle token storage

### Phase 2: Password Management
4. **Password Reset Flow**
   - Backend: `/api/auth/forgot-password`
   - Backend: `/api/auth/reset-password`
   - Frontend: Forgot password page
   - Frontend: Reset password page
   - Email service integration

5. **Password Change**
   - Backend: `/api/auth/change-password`
   - Frontend: Change password form (in profile/settings)

### Phase 3: Enhancements
6. **Email Verification**
   - Add email verification fields
   - Backend: `/api/auth/verify-email`
   - Frontend: Email verification page
   - Email service integration

7. **Security & UX**
   - Rate limiting
   - Account lockout
   - Better error handling
   - Auto-refresh tokens

---

## Technical Decisions Needed

### 1. User Model Architecture
**Question:** How should we structure users?

**Option A: Unified User Model**
```prisma
model User {
  id            String   @id @default(uuid())
  email         String   @unique
  passwordHash  String
  role          UserRole // student, instructor, admin
  studentId     String?  @unique
  instructorId  String?  @unique
  // ... auth fields
}
```
**Pros:** Single source of truth, easier auth
**Cons:** Requires refactoring existing Student/Instructor models

**Option B: Add Auth to Existing Models**
```prisma
model Student {
  // ... existing fields
  passwordHash  String?
  emailVerified Boolean @default(false)
  // ... auth fields
}
```
**Pros:** Minimal changes
**Cons:** Duplication, harder to manage

**Option C: Hybrid (Recommended)**
Keep Student/Instructor for business logic, add User for auth
```prisma
model User {
  id            String   @id @default(uuid())
  email         String   @unique
  passwordHash  String
  role          UserRole
  studentId     String?   @unique
  instructorId  String?   @unique
  // ... auth fields
  student       Student?  @relation(...)
  instructor    Instructor? @relation(...)
}
```
**Pros:** Separation of concerns, flexible
**Cons:** More complex relationships

### 2. Password Requirements
- Minimum length: 8 characters?
- Require uppercase, lowercase, numbers, special chars?
- Password strength meter in frontend?

### 3. Token Expiration
- Current: 7 days
- Should we add refresh tokens?
- Shorter access tokens (15min) + longer refresh tokens (7 days)?

### 4. Email Service
- Already have SendGrid configured
- Use for password reset emails
- Use for email verification

---

## Files to Create/Modify

### Backend
- [ ] `backend/src/api/routes/auth.ts` - NEW: Auth routes
- [ ] `backend/src/services/auth/password.service.ts` - NEW: Password hashing
- [ ] `backend/src/services/auth/auth.service.ts` - NEW: Auth business logic
- [ ] `backend/prisma/schema.prisma` - MODIFY: Add auth fields
- [ ] `backend/prisma/migrations/` - NEW: Migration for auth fields
- [ ] `backend/src/api/middleware/auth.ts` - MODIFY: Maybe add refresh token logic

### Frontend
- [ ] `frontend/src/pages/Login.tsx` - NEW: Login page
- [ ] `frontend/src/pages/Register.tsx` - NEW: Registration page
- [ ] `frontend/src/pages/ForgotPassword.tsx` - NEW: Forgot password
- [ ] `frontend/src/pages/ResetPassword.tsx` - NEW: Reset password
- [ ] `frontend/src/services/api/auth.ts` - NEW: Auth API client
- [ ] `frontend/src/components/AuthScreen.tsx` - MODIFY: Replace with Login or keep as fallback
- [ ] `frontend/src/App.tsx` - MODIFY: Add auth routes
- [ ] `frontend/src/components/DashboardLayout.tsx` - MODIFY: Add logout button

---

## Next Steps

1. **Decide on User Model Architecture** (Option A, B, or C)
2. **Start with Phase 1** - Core authentication
3. **Implement one feature at a time** as requested

Would you like to start with:
- A) Database schema design and migration
- B) Backend login endpoint
- C) Frontend login page
- D) Something else?

