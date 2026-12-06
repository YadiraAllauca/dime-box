package app.dimebox.notifications;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class NotificationFilterTest {

    @Test
    public void keepsPaymentsAndTransfers() {
        assertTrue(NotificationFilter.shouldCapture("You paid $24.99 at Megogo with card ending 7024"));
        assertTrue(NotificationFilter.shouldCapture("Compra aprobada por USD 12,50 en SUPERMAXI con tu tarjeta 1234"));
        assertTrue(NotificationFilter.shouldCapture("Recibiste una transferencia de $100.00 de JUAN PEREZ"));
        assertTrue(NotificationFilter.shouldCapture("Transferencia enviada\nEnviaste 100 a la cuenta 5678"));
        assertTrue(NotificationFilter.shouldCapture("Yapeaste S/ 35 a Maria"));
        assertTrue(NotificationFilter.shouldCapture("Débito de 45,00 en tu cuenta de ahorros"));
        assertTrue(NotificationFilter.shouldCapture("Payment of 1,250.00 EUR received"));
    }

    @Test
    public void dropsOneTimeCodes() {
        assertFalse(NotificationFilter.shouldCapture("Your code is 482913"));
        assertFalse(NotificationFilter.shouldCapture("Tu código de verificación es 482913. No lo compartas."));
        assertFalse(NotificationFilter.shouldCapture("Clave dinámica: 918273 para tu transferencia"));
        assertFalse(NotificationFilter.shouldCapture("Use token 554433 to confirm your payment"));
    }

    @Test
    public void keepsACodeMessageThatAlsoStatesTheAmount() {
        assertTrue(NotificationFilter.shouldCapture("Código 482913 para tu compra de $59.90 en Amazon"));
    }

    @Test
    public void dropsPromosAndTextWithoutMoney() {
        assertFalse(NotificationFilter.shouldCapture("Meet the new app! Faster and simpler."));
        assertFalse(NotificationFilter.shouldCapture("Tienes 3 mensajes nuevos"));
        assertFalse(NotificationFilter.shouldCapture("Your statement is ready"));
        assertFalse(NotificationFilter.shouldCapture(""));
        assertFalse(NotificationFilter.shouldCapture(null));
    }

    @Test
    public void buildsOneTextFromTitleAndTheLongerBody() {
        assertEquals("Bank\nYou paid $5.00 at Cafe, balance $95.00", NotificationFilter.buildText("Bank", "You paid $5.00…", "You paid $5.00 at Cafe, balance $95.00"));
        assertEquals("You paid $5.00", NotificationFilter.buildText(null, " You paid $5.00 ", null));
        assertEquals("Bank", NotificationFilter.buildText("Bank", null, null));
        assertEquals(NotificationFilter.MAX_TEXT, NotificationFilter.buildText("T", "x".repeat(5000), null).length());
    }
}
