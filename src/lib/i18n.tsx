"use client";

import { createContext, useContext, useState, useCallback } from "react";
import type { ReactNode } from "react";

export type Locale = "de" | "en";

const translations = {
  // Login page
  "login.eyebrow": { de: "Kundenportal", en: "Client Portal" },
  "login.staff.eyebrow": { de: "Mitarbeiter-Portal", en: "Employee Portal" },
  "login.headline": { de: "Willkommen zurück.", en: "Welcome back." },
  "login.subtext": {
    de: "Melden Sie sich an, um auf Ihre Performance-Reports und Quartalsberichte zuzugreifen.",
    en: "Sign in to access your performance reports and quarterly statements.",
  },
  "login.customerId.label": { de: "Kunden-ID", en: "Client ID" },
  "login.customerId.placeholder": {
    de: "z. B. CUST-12345",
    en: "e.g. CUST-12345",
  },
  "login.email.label": { de: "E-Mail", en: "Email" },
  "login.email.placeholder": {
    de: "name@telliancapital.ch",
    en: "name@telliancapital.ch",
  },
  "login.altLink.staff": {
    de: "Mitarbeiter-Login",
    en: "Employee login",
  },
  "login.altLink.customer": {
    de: "Kunden-Login",
    en: "Client login",
  },
  "login.password.label": { de: "Passwort", en: "Password" },
  "login.submit": { de: "Anmelden", en: "Sign in" },
  "login.loading": { de: "Wird angemeldet…", en: "Signing in…" },
  "login.forgot": { de: "Passwort vergessen?", en: "Forgot password?" },
  "login.error": {
    de: "Kunden-ID oder Passwort ist ungültig.",
    en: "Client ID or password is invalid.",
  },
  "login.staff.error": {
    de: "E-Mail oder Passwort ist ungültig.",
    en: "Email or password is invalid.",
  },
  // Challenges
  "challenge.newPassword.headline": {
    de: "Passwort festlegen.",
    en: "Set your password.",
  },
  "challenge.newPassword.subtext": {
    de: "Legen Sie ein persönliches Passwort für Ihr Konto fest. Das temporäre Passwort verliert danach seine Gültigkeit.",
    en: "Set a personal password for your account. The temporary password will expire afterwards.",
  },
  "challenge.newPassword.label": { de: "Neues Passwort", en: "New password" },
  "challenge.confirmPassword.label": {
    de: "Passwort wiederholen",
    en: "Confirm password",
  },
  "challenge.newPassword.submit": {
    de: "Passwort speichern",
    en: "Save password",
  },
  "challenge.newPassword.loading": {
    de: "Wird gespeichert…",
    en: "Saving…",
  },
  "challenge.newPassword.successHeadline": {
    de: "Passwort gespeichert.",
    en: "Password saved.",
  },
  "challenge.newPassword.success": {
    de: "Passwort aktualisiert. Bitte melden Sie sich mit Ihrem neuen Passwort an.",
    en: "Password updated. Please sign in with your new password.",
  },
  "challenge.newPassword.saved": { de: "Gespeichert", en: "Saved" },
  "challenge.newPassword.requirements": {
    de: "Anforderungen",
    en: "Requirements",
  },
  "challenge.newPassword.rule.length": {
    de: "Mindestens 8 Zeichen",
    en: "At least 8 characters",
  },
  "challenge.newPassword.rule.uppercase": {
    de: "Mindestens ein Grossbuchstabe",
    en: "At least one uppercase letter",
  },
  "challenge.newPassword.rule.lowercase": {
    de: "Mindestens ein Kleinbuchstabe",
    en: "At least one lowercase letter",
  },
  "challenge.newPassword.rule.digit": {
    de: "Mindestens eine Zahl",
    en: "At least one number",
  },
  "challenge.newPassword.rule.special": {
    de: "Mindestens ein Sonderzeichen",
    en: "At least one special character",
  },
  "challenge.newPassword.progress": {
    de: "{passed} von {total} erfüllt",
    en: "{passed} of {total} met",
  },
  "challenge.mfa.headline": {
    de: "Bestätigungscode eingeben",
    en: "Enter verification code",
  },
  "challenge.mfa.subtext": {
    de: "Geben Sie den Code aus Ihrer Authenticator-App ein.",
    en: "Enter the code from your authenticator app.",
  },
  "challenge.mfa.label": { de: "Code", en: "Code" },
  "challenge.mfaSetup.headline": {
    de: "Authenticator einrichten",
    en: "Set up authenticator",
  },
  "challenge.mfaSetup.subtext": {
    de: "Verknüpfen Sie eine Authenticator-App, um Ihr Konto zusätzlich abzusichern.",
    en: "Link an authenticator app to add an extra layer of security to your account.",
  },
  "challenge.mfaSetup.instructions": {
    de: "Scannen Sie den QR-Code mit Ihrer Authenticator-App (z. B. Google Authenticator, 1Password, Authy) und geben Sie anschliessend den angezeigten 6-stelligen Code ein.",
    en: "Scan the QR code with your authenticator app (e.g. Google Authenticator, 1Password, Authy), then enter the 6-digit code it shows.",
  },
  "challenge.mfaSetup.secret.label": {
    de: "Geheimer Schlüssel",
    en: "Secret key",
  },
  "challenge.mfaSetup.openLink": {
    de: "In Authenticator-App öffnen",
    en: "Open in authenticator app",
  },
  "challenge.mfaSetup.label": {
    de: "Bestätigungscode",
    en: "Verification code",
  },
  "challenge.mfaSetup.skipped": {
    de: "MFA-Einrichtung übersprungen. Bitte erneut anmelden.",
    en: "MFA setup skipped. Please sign in again.",
  },
  "challenge.mfaSetup.skipBlocked": {
    de: "MFA ist für dieses Konto erforderlich und kann nicht übersprungen werden. Bitte wenden Sie sich an den Administrator.",
    en: "MFA is required for this account and cannot be skipped. Please contact your administrator.",
  },
  "challenge.submit": { de: "Bestätigen", en: "Confirm" },

  // Customer activation (magic link)
  "activate.step": { de: "Schritt {n} von 2", en: "Step {n} of 2" },
  "activate.loading.headline": { de: "Link wird geprüft…", en: "Checking your link…" },
  "activate.invalid.headline": { de: "Link ungültig.", en: "Invalid link." },
  "activate.invalid.body": {
    de: "Dieser Aktivierungslink ist ungültig. Bitte wenden Sie sich an Ihren Relationship Manager.",
    en: "This activation link is not valid. Please contact your relationship manager.",
  },
  "activate.expired.headline": { de: "Link abgelaufen.", en: "Link expired." },
  "activate.expired.body": {
    de: "Dieser Aktivierungslink ist abgelaufen. Bitte fordern Sie bei Tellian Capital einen neuen Link an.",
    en: "This activation link has expired. Please ask Tellian Capital for a new link.",
  },
  "activate.completed.headline": { de: "Bereits aktiviert.", en: "Already activated." },
  "activate.completed.body": {
    de: "Dieser Link wurde bereits verwendet. Melden Sie sich mit Ihrer Kunden-ID und Ihrem Passwort an.",
    en: "This link has already been used. Sign in with your client ID and password.",
  },
  // Request for a new activation link (second link of the invitation email)
  "activate.renew.sent.headline": { de: "Neuer Link gesendet.", en: "New link sent." },
  "activate.renew.sent.body": {
    de: "Wir haben Ihnen einen neuen Aktivierungslink per E-Mail gesendet. Er ist {validity} gültig.",
    en: "We have emailed you a new activation link. It is valid for {validity}.",
  },
  "activate.renew.still_valid.headline": { de: "Link noch gültig.", en: "Link still valid." },
  "activate.renew.still_valid.body": {
    de: "Ihr Aktivierungslink ist noch gültig. Bitte verwenden Sie den Link aus Ihrer E-Mail. Einen neuen Link können Sie erst anfordern, wenn er abgelaufen ist.",
    en: "Your activation link is still valid. Please use the link in your email. You can request a new one only after it has expired.",
  },
  "activate.renew.already_requested.headline": {
    de: "Bereits angefordert.",
    en: "Already requested.",
  },
  "activate.renew.already_requested.body": {
    de: "Sie haben bereits einen neuen Aktivierungslink angefordert. Ein weiterer Link kann nicht angefordert werden. Bitte wenden Sie sich an Ihren Relationship Manager.",
    en: "You have already requested a new activation link. Another one cannot be requested. Please contact your relationship manager.",
  },
  "activate.renew.completed.headline": { de: "Bereits aktiviert.", en: "Already activated." },
  "activate.renew.completed.body": {
    de: "Ihr Konto ist bereits aktiviert. Melden Sie sich mit Ihrer Kunden-ID und Ihrem Passwort an.",
    en: "Your account is already activated. Sign in with your client ID and password.",
  },
  "activate.renew.invalid.headline": { de: "Link ungültig.", en: "Invalid link." },
  "activate.renew.invalid.body": {
    de: "Über diesen Link kann kein neuer Aktivierungslink angefordert werden. Bitte wenden Sie sich an Ihren Relationship Manager.",
    en: "A new activation link cannot be requested with this link. Please contact your relationship manager.",
  },
  "activate.renew.send_failed.headline": {
    de: "E-Mail nicht gesendet.",
    en: "Email not sent.",
  },
  "activate.renew.send_failed.body": {
    de: "Der neue Aktivierungslink konnte nicht gesendet werden. Bitte versuchen Sie es später über denselben Link erneut oder wenden Sie sich an Ihren Relationship Manager.",
    en: "The new activation link could not be sent. Please try the same link again later or contact your relationship manager.",
  },
  "activate.verify.headline": { de: "Zugang aktivieren.", en: "Activate your access." },
  "activate.verify.subtext": {
    de: "Geben Sie zur Bestätigung die Kunden-ID ein, die Sie von Tellian Capital erhalten haben.",
    en: "To confirm, enter the client ID you received from Tellian Capital.",
  },
  "activate.verify.submit": { de: "Weiter", en: "Continue" },
  "activate.verify.error": {
    de: "Die Kunden-ID stimmt nicht überein.",
    en: "The client ID does not match.",
  },
  "activate.password.subtext": {
    de: "Legen Sie ein persönliches Passwort für Ihr Konto fest.",
    en: "Set a personal password for your account.",
  },
  "activate.needsLogin.headline": { de: "Passwort gespeichert.", en: "Password saved." },
  "activate.needsLogin.body": {
    de: "Melden Sie sich mit Ihrer Kunden-ID und Ihrem neuen Passwort an.",
    en: "Sign in with your client ID and your new password.",
  },
  "activate.done.headline": { de: "Zugang aktiviert.", en: "Access activated." },
  "activate.done.body": {
    de: "Ihr Konto ist eingerichtet. Sie werden zum Portal weitergeleitet.",
    en: "Your account is set up. Taking you to the portal.",
  },
  "activate.done.cta": { de: "Zum Portal", en: "Go to portal" },
  "activate.toLogin": { de: "Zur Anmeldung", en: "Go to sign in" },
  "activate.error.generic": {
    de: "Etwas ist schiefgelaufen. Bitte versuchen Sie es erneut.",
    en: "Something went wrong. Please try again.",
  },

  "login.support": { de: "Probleme beim Anmelden?", en: "Trouble signing in?" },
  "login.support.link": { de: "Support kontaktieren", en: "Contact support" },
  "login.footer": {
    de: "FINMA-lizenziert · Zürich",
    en: "FINMA-licensed · Zurich",
  },
  "login.back": { de: "Zurück zur Hauptseite", en: "Back to main site" },

  // Portal layout
  "portal.logout": { de: "Abmelden", en: "Sign out" },
  "portal.admin": { de: "Benutzer Management", en: "User Management" },
  "portal.nav.reports": { de: "Ihre Dokumente", en: "Your Documents" },
  "portal.nav.account": { de: "Konto", en: "Account" },
  "portal.nav.clientId": { de: "Kunden-ID", en: "Client ID" },
  "portal.nav.userManagement": {
    de: "Benutzerverwaltung",
    en: "User Management",
  },
  "portal.nav.fileUpload": { de: "Datei-Upload", en: "File Upload" },

  // File upload page
  "upload.headline": { de: "Datei-Upload.", en: "File Upload." },
  "upload.subtext": {
    de: "PDF-Dateien prüfen und in den Dokumentenbereich hochladen.",
    en: "Check PDF files and upload them to the documents area.",
  },
  "upload.kind.label": { de: "Dokumentenart", en: "Document type" },
  "upload.kind.general": { de: "Allgemein", en: "General" },
  "upload.kind.personalized": { de: "Personalisiert", en: "Personalized" },
  "upload.kind.personalizedHint": {
    de: "Dateinamen müssen dem Muster <Bezeichnung>_<Konto-ID>_<Nummer>.pdf entsprechen, z. B. Quartalsbericht2019Q1_10332_09052019.pdf. Jede Datei wird im Ordner ihres Kontos abgelegt.",
    en: "File names must follow <label>_<accountId>_<number>.pdf, e.g. Quartalsbericht2019Q1_10332_09052019.pdf. Each file goes to the folder of its account.",
  },
  "upload.mode.new": { de: "Neue Dateien", en: "New files" },
  "upload.mode.replace": { de: "Dateien ersetzen", en: "Replace files" },
  "upload.step.select": { de: "1. Dateien wählen", en: "1. Select files" },
  "upload.step.summary": { de: "2. Prüfung", en: "2. Summary" },
  "upload.step.upload": { de: "3. Upload", en: "3. Upload" },
  "upload.select.drop": {
    de: "PDF-Dateien hierher ziehen oder auswählen",
    en: "Drag PDF files here or choose them",
  },
  "upload.select.limits": {
    de: "Bis zu {count} PDF-Dateien, höchstens {size} pro Datei.",
    en: "Up to {count} PDF files, {size} per file at most.",
  },
  "upload.select.choose": { de: "Dateien auswählen", en: "Choose files" },
  "upload.select.checking": { de: "Dateien werden geprüft …", en: "Checking files …" },
  "upload.select.tooMany": {
    de: "{n} Dateien gewählt, erlaubt sind höchstens {max} pro Stapel.",
    en: "{n} files selected, at most {max} per batch are allowed.",
  },
  "upload.select.checkFailed": {
    de: "Die vorhandenen Dateien konnten nicht geprüft werden.",
    en: "The existing files could not be checked.",
  },
  "upload.summary.counts": {
    de: "{valid} gültig, {rejected} abgelehnt",
    en: "{valid} valid, {rejected} rejected",
  },
  "upload.summary.personalizedWarning": {
    de: "{n} Dateiname(n) entsprechen dem Muster personalisierter Dokumente (<Bezeichnung>_<Konto-ID>_<Nummer>). Bitte prüfen, ob sie wirklich allgemein sind.",
    en: "{n} file name(s) match the personalized pattern (<label>_<accountId>_<number>). Check that they really are general documents.",
  },
  "upload.summary.confirm": { de: "{n} Dateien hochladen", en: "Upload {n} files" },
  "upload.cancel": { de: "Abbrechen", en: "Cancel" },
  "upload.col.file": { de: "Datei", en: "File" },
  "upload.col.account": { de: "Konto", en: "Account" },
  "upload.col.client": { de: "Mandant", en: "Client" },
  "upload.col.size": { de: "Grösse", en: "Size" },
  "upload.col.status": { de: "Status", en: "Status" },
  "upload.col.reason": { de: "Grund", en: "Reason" },
  "upload.status.valid": { de: "Gültig", en: "Valid" },
  "upload.status.rejected": { de: "Abgelehnt", en: "Rejected" },
  "upload.status.pending": { de: "Wartet", en: "Waiting" },
  "upload.status.uploading": { de: "Lädt hoch", en: "Uploading" },
  "upload.status.done": { de: "Hochgeladen", en: "Uploaded" },
  "upload.status.failed": { de: "Fehlgeschlagen", en: "Failed" },
  "upload.status.routed": { de: "Veröffentlicht", en: "Routed" },
  "upload.status.personalized": { de: "Muster personalisiert", en: "Personalized pattern" },
  "upload.reason.not_pdf": { de: "Keine PDF-Datei", en: "Not a PDF file" },
  "upload.reason.too_large": { de: "Datei zu gross", en: "File too large" },
  "upload.reason.empty": { de: "Datei ist leer", en: "File is empty" },
  "upload.reason.invalid_name": { de: "Ungültiger Dateiname", en: "Invalid file name" },
  "upload.reason.bad_name_pattern": {
    de: "Name entspricht nicht <Bezeichnung>_<Konto-ID>_<Nummer>.pdf",
    en: "Name does not follow <label>_<accountId>_<number>.pdf",
  },
  "upload.reason.unknown_account": { de: "Konto unbekannt", en: "Unknown account" },
  "upload.reason.duplicate_in_batch": {
    de: "Name kommt im Stapel mehrfach vor",
    en: "Name appears more than once in the batch",
  },
  "upload.reason.duplicate": {
    de: "Datei mit diesem Namen existiert bereits",
    en: "A file with this name already exists",
  },
  "upload.reason.not_found": {
    de: "Keine bestehende Datei mit diesem Namen",
    en: "No existing file with this name",
  },
  "upload.reason.missing": {
    de: "Datei ist nicht angekommen",
    en: "File did not arrive",
  },
  "upload.reason.incomplete_batch": {
    de: "Stapel unvollständig, nichts veröffentlicht",
    en: "Batch incomplete, nothing routed",
  },
  "upload.reason.error": { de: "Verarbeitungsfehler", en: "Processing error" },
  "upload.progress.files": {
    de: "{done} von {total} Dateien hochgeladen",
    en: "{done} of {total} files uploaded",
  },
  "upload.progress.failed": {
    de: "{n} Datei(en) fehlgeschlagen. Die übrigen müssen nicht erneut hochgeladen werden.",
    en: "{n} file(s) failed. The others do not need to be uploaded again.",
  },
  "upload.progress.retryAll": { de: "Fehlgeschlagene wiederholen", en: "Retry failed files" },
  "upload.progress.retry": { de: "Wiederholen", en: "Retry" },
  "upload.progress.manifest": {
    de: "Stapel wird abgeschlossen …",
    en: "Finishing the batch …",
  },
  "upload.progress.manifestFailed": {
    de: "Der Stapel konnte nicht abgeschlossen werden.",
    en: "The batch could not be finished.",
  },
  "upload.progress.waiting": {
    de: "Dateien werden geprüft und veröffentlicht …",
    en: "Files are being validated and routed …",
  },
  "upload.progress.timeout": {
    de: "Das Ergebnis liegt noch nicht vor.",
    en: "The result is not available yet.",
  },
  "upload.progress.checkAgain": { de: "Erneut prüfen", en: "Check again" },
  "upload.progress.batch": { de: "Stapel {id}", en: "Batch {id}" },
  "upload.report.headline": { de: "Ergebnis", en: "Result" },
  "upload.report.counts": {
    de: "{routed} veröffentlicht, {rejected} abgelehnt",
    en: "{routed} routed, {rejected} rejected",
  },
  "upload.report.batchFailed": {
    de: "Der Stapel konnte nicht verarbeitet werden: {error}",
    en: "The batch could not be processed: {error}",
  },
  "upload.report.csv": { de: "CSV exportieren", en: "Export CSV" },
  "upload.report.newBatch": { de: "Neuer Stapel", en: "New batch" },
  "upload.tab.upload": { de: "Upload", en: "Upload" },
  "upload.tab.history": { de: "Verlauf", en: "History" },
  "upload.history.loading": { de: "Verlauf wird geladen …", en: "Loading history …" },
  "upload.history.empty": { de: "Noch keine Stapel vorhanden.", en: "No batches yet." },
  "upload.history.error": {
    de: "Der Verlauf konnte nicht geladen werden.",
    en: "The history could not be loaded.",
  },
  "upload.history.refresh": { de: "Aktualisieren", en: "Refresh" },
  "upload.history.col.date": { de: "Datum", en: "Date" },
  "upload.history.col.type": { de: "Art", en: "Type" },
  "upload.history.col.uploader": { de: "Hochgeladen von", en: "Uploaded by" },
  "upload.history.col.action": { de: "Aktion", en: "Action" },
  "upload.history.col.routed": { de: "Veröffentlicht", en: "Routed" },
  "upload.history.col.rejected": { de: "Abgelehnt", en: "Rejected" },
  "upload.history.status.completed": { de: "Abgeschlossen", en: "Completed" },
  "upload.history.status.failed": { de: "Fehlgeschlagen", en: "Failed" },
  "upload.history.view": { de: "Ansehen", en: "View" },
  "upload.history.back": { de: "Zurück zum Verlauf", en: "Back to history" },
  "upload.history.meta": {
    de: "{date} · {uploader} · {action}",
    en: "{date} · {uploader} · {action}",
  },
  "upload.history.page": { de: "Seite {page} von {total}", en: "Page {page} of {total}" },
  "upload.history.prev": { de: "Zurück", en: "Previous" },
  "upload.history.next": { de: "Weiter", en: "Next" },

  // Admin page
  "admin.headline": { de: "Benutzerverwaltung.", en: "User Management." },
  "admin.subtext": {
    de: "Mandanten, Mitarbeitende und Administratoren verwalten.",
    en: "Manage clients, employees and administrators.",
  },
  "admin.create": { de: "Benutzer erstellen", en: "Create user" },
  "admin.col.id": { de: "Kunden-ID", en: "Client ID" },
  "admin.col.name": { de: "Name", en: "Name" },
  "admin.col.role": { de: "Rolle", en: "Role" },
  "admin.col.status": { de: "Status", en: "Status" },
  "admin.col.mfa": { de: "MFA", en: "MFA" },
  "admin.col.actions": { de: "Aktionen", en: "Actions" },
  "admin.col.activation": { de: "Aktivierung", en: "Activation" },
  "admin.activation.none": { de: "Kein Link", en: "No link" },
  "admin.activation.sent": { de: "Link gesendet", en: "Link sent" },
  "admin.activation.opened": { de: "Link geöffnet", en: "Link opened" },
  "admin.activation.verified": { de: "ID bestätigt", en: "ID verified" },
  "admin.activation.completed": { de: "Aktiviert", en: "Activated" },
  "admin.activation.expired": { de: "Link abgelaufen", en: "Link expired" },
  "admin.activation.emailFailed": { de: "E-Mail fehlgeschlagen", en: "Email failed" },
  "admin.activation.emailNotSent": { de: "E-Mail nicht versendet", en: "Email not sent" },
  "admin.activation.expires": { de: "Gültig bis {date}", en: "Valid until {date}" },
  "admin.activation.lastLogin": { de: "Letzte Anmeldung {date}", en: "Last sign-in {date}" },
  "admin.activation.neverLoggedIn": { de: "Nie angemeldet", en: "Never signed in" },
  "admin.activation.linkLabel": { de: "Aktivierungslink", en: "Activation link" },
  "admin.action.resendActivation": { de: "Link erneut senden", en: "Resend link" },
  "admin.confirm.resendTitle": {
    de: "Aktivierungslink erneut senden",
    en: "Resend activation link",
  },
  "admin.confirm.resendBody": {
    de: "Ein neuer Link für {id} wird erstellt und per E-Mail versendet. Der bisherige Link verliert sofort seine Gültigkeit.",
    en: "A new link for {id} will be created and emailed. The previous link stops working immediately.",
  },
  "admin.resend.headline": { de: "Neuer Aktivierungslink", en: "New activation link" },
  "admin.toast.resent": {
    de: "Aktivierungslink für {id} erstellt.",
    en: "Activation link for {id} created.",
  },
  "admin.created.customerBody": {
    de: "Der Aktivierungslink für {id} wurde per E-Mail an {email} gesendet. Er ist einmalig und {validity} gültig.",
    en: "The activation link for {id} has been emailed to {email}. It can be used once and is valid for {validity}.",
  },
  "admin.created.customerBodyNotSent": {
    de: "Der Aktivierungslink für {id} konnte nicht per E-Mail versendet werden. Senden Sie ihn dem Mandanten über einen sicheren Kanal. Er ist einmalig und {validity} gültig.",
    en: "The activation link for {id} could not be emailed. Send it to the client through a secure channel. It can be used once and is valid for {validity}.",
  },
  "admin.created.customerBodyUndeliverable": {
    de: "Es wurde keine E-Mail gesendet: Eine frühere E-Mail an {email} war unzustellbar, die Adresse ist deshalb gesperrt. Korrigieren Sie die E-Mail-Adresse von {id} und senden Sie den Link erneut.",
    en: "No email was sent: an earlier email to {email} could not be delivered, so the address is blocked. Correct the email address of {id} and resend the link.",
  },
  "admin.created.customerBodyOptedOut": {
    de: "Es wurde keine E-Mail gesendet: {email} ist gesperrt, weil der Empfänger sich abgemeldet oder eine frühere E-Mail als Spam gemeldet hat. Senden Sie den Aktivierungslink für {id} über einen sicheren Kanal. Er ist einmalig und {validity} gültig.",
    en: "No email was sent: {email} is blocked because the recipient unsubscribed or reported an earlier email as spam. Send the activation link for {id} through a secure channel. It can be used once and is valid for {validity}.",
  },
  "admin.toast.emailBlocked": {
    de: "E-Mail an {email} nicht gesendet: Adresse gesperrt.",
    en: "Email to {email} not sent: address is blocked.",
  },
  "admin.ttl.days": { de: "{n} Tage", en: "{n} days" },
  "admin.ttl.hours": { de: "{n} Stunden", en: "{n} hours" },
  "admin.bulk.selected": { de: "{count} ausgewählt", en: "{count} selected" },
  "admin.bulk.selectAll": { de: "Alle auswählen", en: "Select all" },
  "admin.bulk.selectRow": { de: "Auswählen", en: "Select" },
  "admin.bulk.clear": { de: "Auswahl aufheben", en: "Clear selection" },
  "admin.bulk.send": { de: "Aktivierungslink senden", en: "Send activation link" },
  "admin.bulk.sending": { de: "Wird gesendet… {done}/{total}", en: "Sending… {done}/{total}" },
  "admin.confirm.bulkResendTitle": {
    de: "Aktivierungslinks senden",
    en: "Send activation links",
  },
  "admin.confirm.bulkResendBody": {
    de: "Für {count} Mandanten wird ein neuer Link erstellt und per E-Mail versendet. Bisherige Links verlieren sofort ihre Gültigkeit.",
    en: "A new link will be created and emailed for {count} clients. Previous links stop working immediately.",
  },
  "admin.confirm.bulkResendSkipped": {
    de: "{skipped} ausgewählte Benutzer werden übersprungen (kein Mandant, inaktiv, bereits aktiviert oder ohne E-Mail).",
    en: "{skipped} selected users will be skipped (not a client, inactive, already activated or no email).",
  },
  "admin.toast.bulkResent": {
    de: "{sent} Aktivierungslinks gesendet.",
    en: "{sent} activation links sent.",
  },
  "admin.toast.bulkResentPartial": {
    de: "{sent} Aktivierungslinks gesendet, {failed} fehlgeschlagen.",
    en: "{sent} activation links sent, {failed} failed.",
  },
  "admin.toast.bulkNoneEligible": {
    de: "Keiner der ausgewählten Benutzer kann einen Aktivierungslink erhalten.",
    en: "None of the selected users can receive an activation link.",
  },
  "admin.status.enabled": { de: "Aktiv", en: "Active" },
  "admin.status.pending": { de: "Ausstehend", en: "Pending" },
  "admin.status.disabled": { de: "Inaktiv", en: "Inactive" },
  "admin.mfa.on": { de: "Ein", en: "On" },
  "admin.mfa.off": { de: "Aus", en: "Off" },
  "admin.role.Admin": { de: "Administrator", en: "Administrator" },
  "admin.role.User": { de: "Mandant", en: "Client" },
  "admin.role.InternalEmployee": { de: "Interner Mitarbeiter", en: "Internal Employee" },
  "admin.role.FileManager": { de: "Dateimanager", en: "File Manager" },
  "admin.action.disable": { de: "Deaktivieren", en: "Deactivate" },
  "admin.action.enable": { de: "Aktivieren", en: "Activate" },
  "admin.action.changeRole": { de: "Rolle ändern", en: "Change role" },
  "admin.action.edit": { de: "Bearbeiten", en: "Edit" },
  "admin.modal.title": {
    de: "Neuen Benutzer erstellen",
    en: "Create new user",
  },
  "admin.modal.subtitle": {
    de: "Alle Pflichtfelder ausfüllen. Das temporäre Passwort wird automatisch generiert.",
    en: "Fill in all required fields. The temporary password is generated automatically.",
  },
  "admin.modal.editSubtitle": {
    de: "Profildaten des Benutzers anpassen.",
    en: "Update the user's profile details.",
  },
  "admin.modal.customerId.placeholder": {
    de: "z.\u00A0B. CUST-20001",
    en: "e.g. CUST-20001",
  },
  "admin.modal.generate": { de: "Neu generieren", en: "Regenerate" },
  "admin.modal.copy": { de: "Kopieren", en: "Copy" },
  "admin.modal.copied": { de: "Kopiert", en: "Copied" },
  "admin.modal.rmNone": { de: "Keinen RM zuordnen", en: "No RM assigned" },
  "admin.modal.image.upload": { de: "Hochladen", en: "Upload" },
  "admin.modal.image.replace": { de: "Ersetzen", en: "Replace" },
  "admin.modal.image.remove": { de: "Entfernen", en: "Remove" },
  "admin.modal.image.crop.title": { de: "Bildausschnitt wählen", en: "Position photo" },
  "admin.modal.image.crop.hint": {
    de: "Ziehen und zoomen Sie das Foto, bis das Gesicht im Kreis sitzt.",
    en: "Drag and zoom the photo until the face sits inside the circle.",
  },
  "admin.modal.image.crop.zoom": { de: "Zoom", en: "Zoom" },
  "admin.modal.image.crop.apply": { de: "Übernehmen", en: "Apply" },
  "admin.modal.image.crop.failed": {
    de: "Das Bild konnte nicht geladen werden. Bitte wählen Sie eine andere Datei.",
    en: "The image could not be loaded. Please choose another file.",
  },
  "admin.modal.editTitle": {
    de: "Benutzer bearbeiten",
    en: "Edit user",
  },
  "admin.modal.customerId": { de: "Kunden-ID", en: "Client ID" },
  "admin.modal.userId": { de: "Benutzer-ID", en: "User ID" },
  "admin.modal.email": { de: "E-Mail", en: "Email" },
  "admin.modal.role": { de: "Rolle", en: "Role" },
  "admin.modal.tempPassword": {
    de: "Temporäres Passwort",
    en: "Temporary password",
  },
  "admin.modal.phone": { de: "Telefon", en: "Phone" },
  "admin.modal.firstName": { de: "Vorname", en: "First name" },
  "admin.modal.lastName": { de: "Nachname", en: "Last name" },
  "admin.modal.street": { de: "Adresse", en: "Address" },
  "admin.modal.city": { de: "Ort", en: "City" },
  "admin.modal.zipCode": { de: "PLZ", en: "ZIP" },
  "admin.modal.assignedRm": {
    de: "Zugeordneter RM",
    en: "Assigned RM",
  },
  "admin.modal.profileImage": { de: "Profilbild", en: "Profile image" },
  "admin.modal.fieldRequired": {
    de: "Pflichtfeld",
    en: "Required",
  },
  "admin.modal.image.invalidType": {
    de: "Bitte JPEG, PNG oder WebP verwenden.",
    en: "Please use JPEG, PNG, or WebP.",
  },
  "admin.modal.image.tooLarge": {
    de: "Bild ist zu gross (max. 100 MB).",
    en: "Image is too large (max 100 MB).",
  },
  "admin.modal.image.uploadFailed": {
    de: "Hochladen fehlgeschlagen. Bitte erneut versuchen.",
    en: "Upload failed. Please try again.",
  },
  "admin.modal.cancel": { de: "Abbrechen", en: "Cancel" },
  "admin.modal.submit": { de: "Erstellen", en: "Create" },
  "admin.modal.creating": { de: "Wird erstellt…", en: "Creating…" },
  "admin.modal.saving": { de: "Wird gespeichert…", en: "Saving…" },
  "admin.modal.save": { de: "Speichern", en: "Save" },
  "admin.created": {
    de: "Benutzer erstellt. Temporäres Passwort:",
    en: "User created. Temporary password:",
  },
  "admin.toast.created.title": {
    de: "Benutzer {id} wurde erstellt.",
    en: "User {id} has been created.",
  },
  "admin.created.headline": {
    de: "Benutzer erstellt",
    en: "User created",
  },
  "admin.created.body": {
    de: "Das temporäre Passwort für {id} wurde erstellt. Senden Sie es dem Benutzer über einen sicheren Kanal. Es wird nach dem Schliessen dieses Dialogs nicht mehr angezeigt.",
    en: "The temporary password for {id} has been created. Send it to the user through a secure channel. It will not be shown again after closing this dialog.",
  },
  "admin.toast.createFailed.fallback": {
    de: "Unerwarteter Fehler beim Erstellen des Benutzers.",
    en: "An unexpected error occurred while creating the user.",
  },
  "admin.toast.updated.title": {
    de: "Benutzer {id} wurde aktualisiert.",
    en: "User {id} has been updated.",
  },
  "admin.toast.deactivated": { de: "{id} deaktiviert.", en: "{id} deactivated." },
  "admin.toast.activated": { de: "{id} aktiviert.", en: "{id} activated." },
  "admin.toast.mfaEnabled": { de: "MFA für {id} aktiviert.", en: "MFA for {id} enabled." },
  "admin.toast.mfaDisabled": { de: "MFA für {id} deaktiviert.", en: "MFA for {id} disabled." },
  "admin.toast.roleChanged": { de: "Rolle für {id} geändert: {role}", en: "Role for {id} changed: {role}" },
  "admin.toast.updateFailed.fallback": {
    de: "Unerwarteter Fehler beim Aktualisieren des Benutzers.",
    en: "An unexpected error occurred while updating the user.",
  },
  "admin.toast.usernameLabel": {
    de: "Benutzername",
    en: "Username",
  },
  "admin.modal.done": {
    de: "Schliessen",
    en: "Close",
  },
  "admin.action.impersonate": {
    de: "Als Benutzer anmelden",
    en: "Sign in as user",
  },
  "admin.action.resetPassword": {
    de: "Passwort zurücksetzen",
    en: "Reset password",
  },
  "admin.action.mfaEnable": { de: "MFA aktivieren", en: "Enable MFA" },
  "admin.action.mfaDisable": { de: "MFA deaktivieren", en: "Disable MFA" },
  "admin.resetPassword.notice": {
    de: "Neues temporäres Passwort",
    en: "New temporary password",
  },
  "admin.resetPassword.body": {
    de: "Das temporäre Passwort für {id} wurde erstellt. Senden Sie es dem Mandanten über einen sicheren Kanal. Es wird nach dem Schliessen dieses Dialogs nicht mehr angezeigt.",
    en: "The temporary password for {id} has been created. Send it to the client through a secure channel. It will not be shown again after closing this dialog.",
  },
  "admin.confirm.deactivateTitle": { de: "Benutzer deaktivieren", en: "Deactivate user" },
  "admin.confirm.deactivateBody": {
    de: "Möchten Sie das Konto {id} wirklich deaktivieren?",
    en: "Do you really want to deactivate account {id}?",
  },
  "admin.confirm.activateTitle": { de: "Benutzer aktivieren", en: "Activate user" },
  "admin.confirm.activateBody": {
    de: "Möchten Sie das Konto {id} reaktivieren?",
    en: "Do you want to reactivate account {id}?",
  },
  "admin.confirm.resetTitle": { de: "Passwort zurücksetzen", en: "Reset password" },
  "admin.confirm.resetBody": {
    de: "Ein neues temporäres Passwort wird für {id} erstellt. Der Mandant muss beim nächsten Login ein neues Passwort festlegen.",
    en: "A new temporary password will be created for {id}. The client must set a new password on next login.",
  },
  "admin.confirm.impersonateTitle": { de: "Als Benutzer anmelden", en: "Sign in as user" },
  "admin.confirm.impersonateBody": {
    de: "Sie werden das Portal als {id} sehen. Alle Aktionen werden protokolliert.",
    en: "You will see the portal as {id}. All actions will be logged.",
  },
  "admin.confirm.cancel": { de: "Abbrechen", en: "Cancel" },
  "admin.confirm.confirm": { de: "Bestätigen", en: "Confirm" },
  "admin.table.empty": { de: "Keine Benutzer gefunden.", en: "No users found." },
  "admin.table.loading": { de: "Wird geladen…", en: "Loading…" },
  "admin.table.error": { de: "Fehler beim Laden der Benutzer.", en: "Error loading users." },
  "admin.search.placeholder": {
    de: "Suchen nach ID, Name, E-Mail…",
    en: "Search by ID, name, email…",
  },
  "admin.filter.role.label": {
    de: "Nach Rolle filtern",
    en: "Filter by role",
  },
  "admin.filter.role.all": { de: "Alle Rollen", en: "All roles" },
  "admin.filter.status.label": {
    de: "Nach Status filtern",
    en: "Filter by status",
  },
  "admin.filter.status.all": { de: "Alle Status", en: "All statuses" },
  "admin.filter.rm.label": {
    de: "Nach Relationship Manager filtern",
    en: "Filter by Relationship Manager",
  },
  "admin.filter.rm.all": { de: "Alle Relationship Manager", en: "All Relationship Managers" },
  "admin.filter.rm.unassigned": { de: "Nicht zugewiesen", en: "Not assigned" },
  "admin.pagination.info": {
    de: "Seite {current} von {total}",
    en: "Page {current} of {total}",
  },

  // Impersonation
  "impersonation.banner": {
    de: "Sie sehen das Portal als {target}",
    en: "You are viewing the portal as {target}",
  },
  "impersonation.exit": {
    de: "Impersonation beenden",
    en: "Exit impersonation",
  },

  // Documents page
  "docs.greeting": { de: "Willkommen, {name}.", en: "Welcome, {name}." },
  "docs.rm.headline": {
    de: "Ihr Relationship Manager",
    en: "Your Relationship Manager",
  },
  "docs.rm.noRm": {
    de: "Noch kein RM zugeordnet.",
    en: "No RM assigned yet.",
  },
  "docs.profile.address": { de: "Adresse", en: "Address" },
  "docs.headline": { de: "Ihre Dokumente.", en: "Your Documents." },
  "docs.count": {
    de: "{n} Dokumente verfügbar",
    en: "{n} documents available",
  },
  "docs.countOne": {
    de: "1 Dokument verfügbar",
    en: "1 document available",
  },
  "docs.rm.contact": { de: "Kontakt aufnehmen", en: "Get in touch" },
  "docs.rm.noPhoto": { de: "Kein Foto verfügbar", en: "No photo available" },

  // Client dashboard — settings / MFA
  "docs.settings.headline": { de: "Einstellungen", en: "Settings" },
  "docs.mfa.title": {
    de: "Zwei-Faktor-Authentifizierung (MFA)",
    en: "Two-factor authentication (MFA)",
  },
  "docs.mfa.status.enabled": { de: "Aktiviert", en: "Enabled" },
  "docs.mfa.status.disabled": { de: "Deaktiviert", en: "Disabled" },
  "docs.mfa.status.notSetUp": { de: "Nicht eingerichtet", en: "Not set up" },
  "docs.mfa.body.notSetUp": {
    de: "Schützen Sie Ihr Konto zusätzlich mit einer Authenticator-App.",
    en: "Add extra protection to your account with an authenticator app.",
  },
  "docs.mfa.body.enabled": {
    de: "Bei jeder Anmeldung wird ein Code aus Ihrer Authenticator-App abgefragt.",
    en: "A code from your authenticator app is required at every sign-in.",
  },
  "docs.mfa.body.disabled": {
    de: "Ihr Authenticator ist eingerichtet, wird bei der Anmeldung aber nicht abgefragt.",
    en: "Your authenticator is set up but not requested at sign-in.",
  },
  "docs.mfa.setup": { de: "MFA einrichten", en: "Set up MFA" },
  "docs.mfa.reset": { de: "MFA zurücksetzen", en: "Reset MFA" },
  "docs.mfa.enable": { de: "MFA aktivieren", en: "Enable MFA" },
  "docs.mfa.disable": { de: "MFA deaktivieren", en: "Disable MFA" },
  "docs.mfa.reset.headline": { de: "Authenticator zurücksetzen", en: "Reset authenticator" },
  "docs.mfa.reset.subtext": {
    de: "Der bisherige Authenticator wird ersetzt, sobald Sie den neuen Code bestätigen.",
    en: "Your current authenticator is replaced once you confirm the new code.",
  },
  "docs.mfa.cancel": { de: "Abbrechen", en: "Cancel" },
  "docs.mfa.confirmDisable.title": { de: "MFA deaktivieren?", en: "Disable MFA?" },
  "docs.mfa.confirmDisable.body": {
    de: "Ihr Konto ist danach nur noch durch Ihr Passwort geschützt. Sie können MFA jederzeit wieder aktivieren.",
    en: "Your account will then be protected by your password only. You can enable MFA again at any time.",
  },
  "docs.mfa.toast.setUp": { de: "MFA eingerichtet und aktiviert.", en: "MFA set up and enabled." },
  "docs.mfa.toast.reset": { de: "Authenticator zurückgesetzt.", en: "Authenticator reset." },
  "docs.mfa.toast.enabled": { de: "MFA aktiviert.", en: "MFA enabled." },
  "docs.mfa.toast.disabled": { de: "MFA deaktiviert.", en: "MFA disabled." },
  "docs.mfa.error.code": { de: "Ungültiger Bestätigungscode.", en: "Invalid verification code." },
  "docs.mfa.error.session": {
    de: "Sitzung abgelaufen. Bitte melden Sie sich erneut an.",
    en: "Session expired. Please sign in again.",
  },
  "docs.mfa.error.generic": {
    de: "MFA-Änderung fehlgeschlagen. Bitte versuchen Sie es erneut.",
    en: "MFA change failed. Please try again.",
  },
  "docs.loading": { de: "Berichte werden geladen…", en: "Loading reports…" },
  "docs.error": { de: "Fehler beim Laden der Berichte.", en: "Error loading reports." },
  "docs.countMore": {
    de: "{n}+ Dokumente verfügbar",
    en: "{n}+ documents available",
  },
  "docs.loadMore": { de: "Mehr laden", en: "Load more" },
  "docs.download": { de: "Herunterladen", en: "Download" },
  "docs.search.placeholder": {
    de: "Berichte suchen…",
    en: "Search reports…",
  },
  "docs.col.title": { de: "Titel", en: "Title" },
  "docs.col.category": { de: "Kategorie", en: "Category" },
  "docs.col.date": { de: "Datum", en: "Date" },
  "docs.category.quarterly": { de: "Quartalsbericht", en: "Quarterly report" },
  "docs.category.annual": { de: "Jahresbericht", en: "Annual report" },
  "docs.category.segmentation": { de: "Kundensegmentierung", en: "Client segmentation" },
  "docs.category.general": { de: "Allgemein", en: "General" },
  "docs.filter.category.all": { de: "Alle Kategorien", en: "All categories" },
  "docs.filter.category.label": { de: "Nach Kategorie filtern", en: "Filter by category" },
  "docs.tabs.label": { de: "Kategorien", en: "Categories" },
  "docs.tab.showAll": { de: "Alle Dokumente anzeigen", en: "Show all documents" },
  "docs.tab.quarterly": { de: "Quartalsberichte", en: "Quarterly reports" },
  "docs.tab.annual": { de: "Jahresberichte", en: "Annual reports" },
  "docs.tab.segmentation": { de: "Kunden\u00ADsegmentierung", en: "Client segmentation" },
  "docs.tab.general": { de: "Allgemein", en: "General" },
  "docs.tab.latest": { de: "Zuletzt {date}", en: "Latest {date}" },
  "docs.tab.none": { de: "Noch keine", en: "None yet" },
  "docs.countSince": {
    de: "{n} Dokumente seit {year}",
    en: "{n} documents since {year}",
  },
  "docs.year.count": { de: "{n} Dokumente", en: "{n} documents" },
  "docs.year.countOne": { de: "1 Dokument", en: "1 document" },
  "docs.year.undated": { de: "Ohne Datum", en: "Undated" },
  "docs.years.expandAll": { de: "Alle Jahre aufklappen", en: "Expand all years" },
  "docs.years.collapseAll": { de: "Alle Jahre zuklappen", en: "Collapse all years" },
  "docs.preview.label": { de: "Vorschau: {title}", en: "Preview: {title}" },
  "docs.preview.close": { de: "Vorschau schliessen", en: "Close preview" },
  "docs.preview.period": { de: "Zeitraum", en: "Period" },
  "docs.preview.file": { de: "Datei", en: "File" },
  "docs.empty.category.headline": {
    de: "Noch keine Dokumente in dieser Kategorie.",
    en: "No documents in this category yet.",
  },
  "docs.filters.reset": { de: "Filter zurücksetzen", en: "Reset filters" },
  "docs.col.format": { de: "Format", en: "Format" },
  "docs.sort.label": { de: "Sortieren nach", en: "Sort by" },
  "docs.sort.newest": { de: "Neueste zuerst", en: "Newest first" },
  "docs.sort.oldest": { de: "Älteste zuerst", en: "Oldest first" },
  "docs.sort.titleAsc": { de: "Titel A–Z", en: "Title A–Z" },
  "docs.sort.titleDesc": { de: "Titel Z–A", en: "Title Z–A" },
  "docs.pagination.info": {
    de: "Seite {current} von {total}",
    en: "Page {current} of {total}",
  },
  "docs.empty.headline": {
    de: "Noch keine Berichte verfügbar.",
    en: "No reports available yet.",
  },
  "docs.empty.subtitle": {
    de: "Sobald neue Dokumente bereitstehen, werden sie hier angezeigt.",
    en: "New documents will appear here once they are ready.",
  },
  "docs.empty.search.headline": {
    de: "Keine Treffer.",
    en: "No matches.",
  },
  "docs.empty.search.subtitle": {
    de: "Passen Sie Ihre Suche an oder löschen Sie sie, um alle Berichte zu sehen.",
    en: "Adjust your search or clear it to see all reports.",
  },

  // Document types
  "type.Quartalsbericht": { de: "Quartalsbericht", en: "Quarterly report" },
  "type.Monatsbericht": { de: "Monatsbericht", en: "Monthly report" },

  // Validation
  "validation.customerId.required": {
    de: "Pflichtfeld",
    en: "Required",
  },
  "validation.customerId.invalid": {
    de: "Ungültige Kunden-ID",
    en: "Invalid client ID",
  },
  "validation.email.required": {
    de: "Pflichtfeld",
    en: "Required",
  },
  "validation.email.invalid": {
    de: "Ungültige E-Mail-Adresse",
    en: "Invalid email address",
  },
  "validation.password.required": {
    de: "Pflichtfeld",
    en: "Required",
  },
  "validation.password.policy": {
    de: "Mindestens 8 Zeichen mit Gross-/Kleinbuchstaben, Zahl und Sonderzeichen.",
    en: "At least 8 characters with upper- and lowercase letters, a number and a special character.",
  },
  "validation.mfaCode": {
    de: "Code muss aus 6 Ziffern bestehen.",
    en: "Code must be 6 digits.",
  },
  "validation.password.mismatch": {
    de: "Die Passwörter stimmen nicht überein.",
    en: "Passwords do not match.",
  },
} as const;

type TranslationKey = keyof typeof translations;

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>("de");

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => {
      const entry = translations[key];
      if (!entry) return key;
      let text: string = entry[locale] ?? entry.de;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.split(`{${k}}`).join(String(v));
        }
      }
      return text;
    },
    [locale],
  );

  return <I18nContext value={{ locale, setLocale, t }}>{children}</I18nContext>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
