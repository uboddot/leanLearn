-- Only logged in users can send feedback, so there are no visitors to reach through a contact.
alter table feedback
   drop column contact;
