import { Box, BoxProps, Typography } from "@mui/material";

type DisclaimerProps = Omit<BoxProps, 'border'> & {
    border?: number
    marginTop?: number
}

export default function Disclaimer({ border, marginTop, ...props }: DisclaimerProps) {
    return <Box {...props} sx={{ border, marginTop, ...props.sx }}>
    <Typography sx={{ marginBottom: 2, marginLeft: 1, marginRight: 1 }}>The OGA is only providing an introduction service
    between potential skipper and potential crew.
    </Typography>
    <Typography sx={{ marginBottom: 2, marginLeft: 1, marginRight: 1 }}>
        No recommendation is made or implied on the suitability of skipper or crew,
        nor of the seaworthiness of the vessel or any safety equipment.</Typography>
        <Typography sx={{ marginLeft: 1, marginRight: 1 }}>Furthermore each party must assure
        themselves that they wish to proceed with any arrangement</Typography>
    </Box>;
}