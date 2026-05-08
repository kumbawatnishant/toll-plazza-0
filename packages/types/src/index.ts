export type TollReceipt = {
  ticketNumber: string
  transactionCode: string
  plazaName: string
  boothCode: string
  operatorName: string
  operatorCode: string
  transactionTimeIso: string
  vehicleNo: string
  vehicleTypeLabel: string
  journeyType: string
  paymentModeLabel: string
  tollAmount: number
  overloadFee: number
  totalFare: number
  standardWeightKg?: number
  actualWeightKg?: number
  footerLines: string[]
}
