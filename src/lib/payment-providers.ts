// Ethiopian Payment Provider configuration
// Each provider has instructions for manual payment (USSD, bank transfer, etc.)

export interface PaymentProvider {
  id: string
  name: string
  shortName: string
  color: string
  icon: string
  ussdCode?: string
  accountName?: string
  accountNumber?: string
  bankName?: string
  swiftCode?: string
  instructions: string[]
}

export const PAYMENT_PROVIDERS: Record<string, PaymentProvider> = {
  TELEBIRR: {
    id: 'TELEBIRR',
    name: 'Telebirr',
    shortName: 'Telebirr',
    color: '#e30613',
    icon: 'telebirr',
    ussdCode: '*127#',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '0912345678',
    instructions: [
      'Dial *127# on your phone',
      'Select "Send Money"',
      'Enter merchant number: 0912345678',
      'Enter the amount shown',
      'Enter your Telebirr PIN',
      'Save the transaction ID as proof of payment',
      'Enter the transaction ID below to confirm',
    ],
  },
  CBE: {
    id: 'CBE',
    name: 'Commercial Bank of Ethiopia',
    shortName: 'CBE',
    color: '#1a5276',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '1000200001234',
    bankName: 'Commercial Bank of Ethiopia',
    swiftCode: 'CBETETAA',
    instructions: [
      'Visit any CBE branch or use CBE Mobile Banking',
      'Transfer to Account: 1000200001234',
      'Account Name: Lunch Schedule Viditure Teams',
      'Bank: Commercial Bank of Ethiopia',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  DASHEN: {
    id: 'DASHEN',
    name: 'Dashen Bank',
    shortName: 'Dashen',
    color: '#0066b3',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '5020123456789',
    bankName: 'Dashen Bank',
    swiftCode: 'DASHETAA',
    instructions: [
      'Visit any Dashen Bank branch or use Dashen Mobile',
      'Transfer to Account: 5020123456789',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  AWASH: {
    id: 'AWASH',
    name: 'Awash Bank',
    shortName: 'Awash',
    color: '#e74c3c',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '0130123456789',
    bankName: 'Awash Bank',
    swiftCode: 'AWASHETAA',
    instructions: [
      'Visit any Awash Bank branch or use Awash Mobile',
      'Transfer to Account: 0130123456789',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  HIBRET: {
    id: 'HIBRET',
    name: 'Hibret Bank',
    shortName: 'Hibret',
    color: '#2ecc71',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '0150123456789',
    bankName: 'Hibret Bank',
    instructions: [
      'Visit any Hibret Bank branch',
      'Transfer to Account: 0150123456789',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  ABAY: {
    id: 'ABAY',
    name: 'Bank of Abyssinia',
    shortName: 'Abay',
    color: '#8e44ad',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '0160123456789',
    bankName: 'Bank of Abyssinia',
    instructions: [
      'Visit any Bank of Abyssinia branch or use Abay Mobile',
      'Transfer to Account: 0160123456789',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  WEGAGEN: {
    id: 'WEGAGEN',
    name: 'Wegagen Bank',
    shortName: 'Wegagen',
    color: '#f39c12',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '0170123456789',
    bankName: 'Wegagen Bank',
    instructions: [
      'Visit any Wegagen Bank branch',
      'Transfer to Account: 0170123456789',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  COOP: {
    id: 'COOP',
    name: 'Cooperative Bank of Oromia',
    shortName: 'Coop',
    color: '#27ae60',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '0180123456789',
    bankName: 'Cooperative Bank of Oromia',
    instructions: [
      'Visit any Coop Bank branch or use Coopay-ECash',
      'Transfer to Account: 0180123456789',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  BERHAN: {
    id: 'BERHAN',
    name: 'Berhan Bank',
    shortName: 'Berhan',
    color: '#c0392b',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '0190123456789',
    bankName: 'Berhan Bank',
    instructions: [
      'Visit any Berhan Bank branch',
      'Transfer to Account: 0190123456789',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
  OTHER: {
    id: 'OTHER',
    name: 'Other Ethiopian Bank',
    shortName: 'Other',
    color: '#7f8c8d',
    icon: 'bank',
    accountName: 'Lunch Schedule Viditure Teams',
    accountNumber: '1000200001234',
    bankName: 'Commercial Bank of Ethiopia',
    instructions: [
      'Transfer to CBE Account: 1000200001234',
      'Account Name: Lunch Schedule Viditure Teams',
      'Use the payment reference shown below',
      'Enter the bank transaction reference below to confirm',
    ],
  },
}

export const PAYMENT_TYPES = [
  { id: 'LUNCH_FEE', label: 'Lunch Fee', defaultAmount: 200 },
  { id: 'MEMBERSHIP', label: 'Membership Fee', defaultAmount: 1000 },
  { id: 'DEPOSIT', label: 'Security Deposit', defaultAmount: 500 },
  { id: 'PENALTY', label: 'Penalty', defaultAmount: 100 },
  { id: 'CUSTOM', label: 'Custom Payment', defaultAmount: 0 },
] as const

export function generatePaymentReference(): string {
  const year = new Date().getFullYear()
  const random = Math.floor(Math.random() * 999999).toString().padStart(6, '0')
  return `LS-${year}-${random}`
}
