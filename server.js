require('dotenv').config();
const express = require('express');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const cors = require('cors');

const app = express();

// Configuration CORS
app.use(cors({
  origin: ['https://appytv.free.nf', 'http://localhost:3000'],
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route de test
app.get('/', (req, res) => {
  res.json({ 
    message: 'Stripe Backend API', 
    status: 'online',
    endpoints: ['/create-checkout-session', '/verify-payment/:id', '/health']
  });
});

// Route santé
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Créer une session de paiement
app.post('/create-checkout-session', async (req, res) => {
  try {
    const { priceId, seriesId, userId, purchaseType, duration, successUrl, cancelUrl } = req.body;
    
    // Déterminer l'URL de succès
    const finalSuccessUrl = successUrl || `${req.headers.origin || 'https://appytv.free.nf'}/apps/appytv+/payement/success.html`;
    const finalCancelUrl = cancelUrl || `${req.headers.origin || 'https://appytv.free.nf'}/apps/appytv+/payement/cancel.html`;
    
    // Créer la session Stripe
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price: priceId,
        quantity: 1,
      }],
      mode: 'payment',
      success_url: `${finalSuccessUrl}?session_id={CHECKOUT_SESSION_ID}&series_id=${seriesId}&user_id=${userId}&type=${purchaseType}&duration=${duration}`,
      cancel_url: finalCancelUrl,
      metadata: {
        series_id: seriesId,
        user_id: userId,
        purchase_type: purchaseType,
        duration: duration
      }
    });
    
    res.json({ 
      success: true, 
      sessionId: session.id,
      url: session.url 
    });
    
  } catch (error) {
    console.error('Erreur Stripe:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Vérifier le statut d'un paiement
app.get('/verify-payment/:sessionId', async (req, res) => {
  try {
    const session = await stripe.checkout.sessions.retrieve(req.params.sessionId);
    
    res.json({
      paid: session.payment_status === 'paid',
      status: session.payment_status,
      amount_total: session.amount_total ? session.amount_total / 100 : 0,
      currency: session.currency,
      metadata: session.metadata,
      customer_email: session.customer_details?.email
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur le port ${PORT}`);
  console.log(`🔗 URL: http://localhost:${PORT}`);
});
