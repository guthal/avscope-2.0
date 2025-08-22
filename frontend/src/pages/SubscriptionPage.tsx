import React from 'react';
import { Container, Typography, Box } from '@mui/material';

const SubscriptionPage: React.FC = () => {
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography variant="h4" gutterBottom>
          Subscription Management
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Subscription plans and payment management will be implemented here.
        </Typography>
      </Box>
    </Container>
  );
};

export default SubscriptionPage;