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
  "challenge.mfaSetup.skip": {
    de: "Vorerst überspringen",
    en: "Skip for now",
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
  "upload.placeholder": {
    de: "Der Datei-Upload wird hier in Kürze verfügbar sein.",
    en: "File upload will be available here soon.",
  },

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
  "docs.col.date": { de: "Datum", en: "Date" },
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
