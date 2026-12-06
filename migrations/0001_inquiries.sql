CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY,
  schemaVersion INTEGER NOT NULL CHECK(schemaVersion=3),
  source TEXT NOT NULL CHECK(source IN ('inbound_phone','manual_qa')),
  callId TEXT NOT NULL,
  requestId TEXT NOT NULL,
  receivedAtUtc TEXT NOT NULL,
  department TEXT NOT NULL CHECK(department IN ('sales','booking','support','technical','billing','reception','followup')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','resolved','closed')),
  test INTEGER NOT NULL DEFAULT 1 CHECK(test=1),
  marketingConsent INTEGER NOT NULL DEFAULT 0 CHECK(marketingConsent=0),
  "callerName" TEXT,
  "customerType" TEXT CHECK ("customerType" IN ('new_client','existing_client','general_caller','unknown')),
  "inquiryType" TEXT CHECK ("inquiryType" IN ('new_service','quote_pricing','website_development','seo_audit','social_media','digital_ads','graphic_design','video_content','partnership','free_website_assessment','referral_program','consultation_request','reschedule_cancel','project_status','service_change','complaint','account_support','technical_issue','outage','invoice_payment','refund_dispute','staff_directory','business_information','general_question','other','vendor_job_media','callback_request','opt_out','wrong_number_spam')),
  "inquirySummary" TEXT,
  "serviceNeeded" TEXT,
  "preferredCallbackNumber" TEXT,
  "numberConfirmed" INTEGER NOT NULL DEFAULT 0 CHECK ("numberConfirmed" IN (0,1)),
  "preferredCallbackDate" TEXT,
  "preferredCallbackTime" TEXT,
  "callbackTimezone" TEXT CHECK ("callbackTimezone" IN ('America/Toronto')),
  "callbackPermission" INTEGER NOT NULL DEFAULT 0 CHECK ("callbackPermission" IN (0,1)),
  "urgency" TEXT CHECK ("urgency" IN ('routine','urgent','unknown')),
  "callerCity" TEXT CHECK ("callerCity" IN ('Hamilton','Burlington','Toronto','Mississauga','Oakville','Other','Unknown')),
  "callerProvince" TEXT CHECK ("callerProvince" IN ('Ontario','Other','Unknown')),
  "meetingPreference" TEXT CHECK ("meetingPreference" IN ('phone','video','customer_visits_us','team_visits_customer','no_meeting','unknown')),
  "meetingLocation" TEXT,
  "expectedOutcome" TEXT,
  "meetingPurpose" TEXT,
  "offerInterest" TEXT CHECK ("offerInterest" IN ('free_website_assessment','referral_program','both','none','unknown')),
  "websiteUrl" TEXT,
  "referralInterest" TEXT CHECK ("referralInterest" IN ('program_details','has_referral','unknown')),
  "businessName" TEXT,
  "customerReference" TEXT,
  UNIQUE(callId,requestId)
);
CREATE INDEX IF NOT EXISTS inquiries_status ON inquiries(status);
CREATE INDEX IF NOT EXISTS inquiries_type ON inquiries(inquiryType);
CREATE INDEX IF NOT EXISTS inquiries_date ON inquiries(receivedAtUtc);
CREATE INDEX IF NOT EXISTS inquiries_callback ON inquiries(preferredCallbackDate,preferredCallbackTime);
CREATE INDEX IF NOT EXISTS inquiries_dept ON inquiries(department);
