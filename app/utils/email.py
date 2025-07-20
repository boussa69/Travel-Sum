# Email integration with SendGrid
import os
import base64
import logging
from typing import Optional
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail, Attachment, FileContent, FileName, FileType, Disposition

logger = logging.getLogger(__name__)

# Initialize SendGrid client
sg = None
try:
    sendgrid_key = os.getenv("SENDGRID_API_KEY")
    if sendgrid_key:
        sg = SendGridAPIClient(sendgrid_key)
        logger.info("SendGrid client initialized")
    else:
        logger.warning("SENDGRID_API_KEY not found - email functionality disabled")
except Exception as e:
    logger.error(f"Failed to initialize SendGrid: {e}")

def send_quote_email(to_email: str, pdf_bytes: bytes, quote_code: str, customer_name: str = "") -> bool:
    """Send quote PDF to customer via email"""
    if not sg:
        logger.error("SendGrid not configured - cannot send email")
        return False
    
    try:
        # Create email content
        subject = f"Your Transportation Quote {quote_code}"
        
        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #DC834E, #B8693A); color: white; padding: 30px; text-align: center;">
                <h1 style="margin: 0; font-size: 28px;">TravelSum</h1>
                <p style="margin: 10px 0 0 0; font-size: 16px;">Professional Transportation Services</p>
            </div>
            
            <div style="padding: 30px; background: #f8f9fa;">
                <h2 style="color: #DC834E; margin-top: 0;">Dear {customer_name or 'Valued Customer'},</h2>
                
                <p style="font-size: 16px; line-height: 1.6; color: #333;">
                    Thank you for choosing TravelSum for your transportation needs. 
                    Please find your detailed quote attached to this email.
                </p>
                
                <div style="background: white; border-left: 4px solid #DC834E; padding: 20px; margin: 20px 0;">
                    <h3 style="color: #DC834E; margin-top: 0;">Quote Details</h3>
                    <p style="margin: 0; font-size: 16px;"><strong>Quote Number:</strong> {quote_code}</p>
                    <p style="margin: 5px 0 0 0; color: #666;">Valid for 30 days from issue date</p>
                </div>
                
                <p style="font-size: 16px; line-height: 1.6; color: #333;">
                    Our team is ready to assist you with any questions about your quote. 
                    Simply reply to this email or contact us directly.
                </p>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="mailto:sales@travelsum.com" 
                       style="background: #DC834E; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                        Contact Our Team
                    </a>
                </div>
            </div>
            
            <div style="background: #333; color: white; padding: 20px; text-align: center; font-size: 14px;">
                <p style="margin: 0;">TravelSum - Smart Transportation Solutions</p>
                <p style="margin: 10px 0 0 0; color: #ccc;">
                    Email: sales@travelsum.com | Phone: +20 123 456 7890
                </p>
            </div>
        </div>
        """
        
        # Create email message
        message = Mail(
            from_email="sales@travelsum.com",
            to_emails=to_email,
            subject=subject,
            html_content=html_content
        )
        
        # Attach PDF
        encoded_pdf = base64.b64encode(pdf_bytes).decode()
        attachment = Attachment(
            FileContent(encoded_pdf),
            FileName(f"Quote_{quote_code}.pdf"),
            FileType("application/pdf"),
            Disposition("attachment")
        )
        message.attachment = attachment
        
        # Send email
        response = sg.send(message)
        logger.info(f"Quote email sent to {to_email} - Status: {response.status_code}")
        return response.status_code == 202
        
    except Exception as e:
        logger.error(f"Failed to send quote email: {e}")
        return False

def send_booking_notification(booking_code: str, customer_name: str, quote_details: dict) -> bool:
    """Send booking confirmation notification to operations team"""
    if not sg:
        logger.error("SendGrid not configured - cannot send notification")
        return False
    
    try:
        ops_email = "ops@travelsum.com"  # Configure this in production
        
        subject = f"🎯 New Booking Confirmed: {booking_code}"
        
        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #28a745; color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0;">🎯 New Booking Alert</h1>
                <p style="margin: 10px 0 0 0;">Immediate action required</p>
            </div>
            
            <div style="padding: 20px; background: #f8f9fa;">
                <h2 style="color: #28a745; margin-top: 0;">Booking Details</h2>
                
                <div style="background: white; padding: 20px; border-radius: 5px; margin-bottom: 20px;">
                    <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                            <td style="padding: 8px 0; font-weight: bold; width: 40%;">Booking Code:</td>
                            <td style="padding: 8px 0;">{booking_code}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px 0; font-weight: bold;">Customer:</td>
                            <td style="padding: 8px 0;">{customer_name}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px 0; font-weight: bold;">Travel Date:</td>
                            <td style="padding: 8px 0;">{quote_details.get('travel_date', 'N/A')}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px 0; font-weight: bold;">Route:</td>
                            <td style="padding: 8px 0;">{quote_details.get('pickup_location', 'N/A')} → {quote_details.get('dropoff_location', 'N/A')}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px 0; font-weight: bold;">Passengers:</td>
                            <td style="padding: 8px 0;">{quote_details.get('pax_count', 'N/A')}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px 0; font-weight: bold;">Vehicle:</td>
                            <td style="padding: 8px 0;">{quote_details.get('vehicle_type_name', 'N/A')}</td>
                        </tr>
                        <tr>
                            <td style="padding: 8px 0; font-weight: bold;">Total Value:</td>
                            <td style="padding: 8px 0; color: #28a745; font-weight: bold;">€{quote_details.get('total_cost', 0):,.2f}</td>
                        </tr>
                    </table>
                </div>
                
                <div style="background: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px;">
                    <h3 style="color: #856404; margin-top: 0;">⚡ Action Required</h3>
                    <ul style="margin: 0; color: #856404;">
                        <li>Allocate vehicle and driver resources</li>
                        <li>Check calendar for conflicts</li>
                        <li>Confirm all logistics arrangements</li>
                        <li>Send confirmation to customer</li>
                    </ul>
                </div>
            </div>
        </div>
        """
        
        message = Mail(
            from_email="system@travelsum.com",
            to_emails=ops_email,
            subject=subject,
            html_content=html_content
        )
        
        response = sg.send(message)
        logger.info(f"Booking notification sent - Status: {response.status_code}")
        return response.status_code == 202
        
    except Exception as e:
        logger.error(f"Failed to send booking notification: {e}")
        return False

def send_password_reset_email(to_email: str, reset_token: str, base_url: str) -> bool:
    """Send password reset email with secure link"""
    if not sg:
        logger.error("SendGrid not configured - cannot send password reset")
        return False
    
    try:
        reset_link = f"{base_url}/auth/reset?token={reset_token}"
        
        subject = "Reset Your TravelSum Password"
        
        html_content = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #DC834E; color: white; padding: 20px; text-align: center;">
                <h1 style="margin: 0;">TravelSum</h1>
                <p style="margin: 10px 0 0 0;">Password Reset Request</p>
            </div>
            
            <div style="padding: 30px; background: #f8f9fa;">
                <h2 style="color: #DC834E; margin-top: 0;">Reset Your Password</h2>
                
                <p style="font-size: 16px; line-height: 1.6; color: #333;">
                    We received a request to reset your password. Click the button below to set a new password:
                </p>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="{reset_link}" 
                       style="background: #DC834E; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">
                        Reset Password
                    </a>
                </div>
                
                <div style="background: #e7f3ff; border-left: 4px solid #007bff; padding: 15px; margin: 20px 0;">
                    <p style="margin: 0; color: #004085;">
                        <strong>Security Note:</strong> This link expires in 1 hour for your security. 
                        If you didn't request this reset, please ignore this email.
                    </p>
                </div>
                
                <p style="font-size: 14px; color: #666; line-height: 1.5;">
                    If the button doesn't work, copy and paste this link into your browser:<br>
                    <span style="word-break: break-all;">{reset_link}</span>
                </p>
            </div>
            
            <div style="background: #333; color: white; padding: 20px; text-align: center; font-size: 14px;">
                <p style="margin: 0;">TravelSum Security Team</p>
            </div>
        </div>
        """
        
        message = Mail(
            from_email="security@travelsum.com",
            to_emails=to_email,
            subject=subject,
            html_content=html_content
        )
        
        response = sg.send(message)
        logger.info(f"Password reset email sent to {to_email} - Status: {response.status_code}")
        return response.status_code == 202
        
    except Exception as e:
        logger.error(f"Failed to send password reset email: {e}")
        return False